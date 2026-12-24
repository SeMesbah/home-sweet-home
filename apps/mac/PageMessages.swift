import AppKit
import UserNotifications
import WebKit

/// Everything the page tells the app. The list stands in src/app/host.ts.
@MainActor
final class PageMessages: NSObject, WKScriptMessageHandler, UNUserNotificationCenterDelegate {
    struct Session: Decodable {
        let title: String
        let endsAt: Double?
    }

    private struct Message: Decodable {
        let type: String
        let session: Session?
        let title: String?
        let body: String?
        let name: String?
        let content: String?
    }

    private static let bridge = """
        Object.defineProperty(window, 'sweetHome', {
          value: Object.freeze({
            post: (message) => window.webkit.messageHandlers.sweetHome.postMessage(String(message)),
          }),
        });
        """
    private static let alert = "alert"

    weak var test: TestRun?
    var showWindow: () -> Void = {}

    private var activity: (any NSObjectProtocol)?
    private var askedForAlerts = false

    var sessionRuns: Bool { activity != nil }

    func attach(to controller: WKUserContentController) {
        controller.add(self, name: "sweetHome")
        controller.addUserScript(
            WKUserScript(source: Self.bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )
    }

    func listenForAlerts() {
        UNUserNotificationCenter.current().delegate = self
    }

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage
    ) {
        guard message.frameInfo.isMainFrame,
              let text = message.body as? String,
              let told = try? JSONDecoder().decode(Message.self, from: Data(text.utf8))
        else { return }
        switch told.type {
        case "session":
            follow(told.session)
        case "alert":
            guard let title = told.title, let body = told.body else { return }
            showAlert(title: String(title.prefix(100)), body: String(body.prefix(300)))
        case "closeAlert":
            UNUserNotificationCenter.current()
                .removeDeliveredNotifications(withIdentifiers: [Self.alert])
        case "save":
            guard let name = told.name, let content = told.content else { return }
            save(content, as: Self.plainName(name), over: message.webView?.window)
        default:
            break
        }
    }

    /// While a session runs, macOS must not slow the app down when its window is out of sight.
    func follow(_ session: Session?) {
        if let session {
            test?.log("session \(session.title)")
            if activity == nil {
                activity = ProcessInfo.processInfo.beginActivity(
                    options: .userInitiatedAllowingIdleSystemSleep,
                    reason: "A focus session runs"
                )
            }
            askForAlerts()
        } else if let running = activity {
            test?.log("session over")
            ProcessInfo.processInfo.endActivity(running)
            activity = nil
        }
    }

    private func askForAlerts() {
        guard !askedForAlerts else { return }
        askedForAlerts = true
        // The page rings its own bell, so no sound is asked for.
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert]) { @Sendable _, _ in }
    }

    private func showAlert(title: String, body: String) {
        test?.log("alert \(title)")
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        let request = UNNotificationRequest(identifier: Self.alert, content: content, trigger: nil)
        UNUserNotificationCenter.current().add(request) { @Sendable error in
            guard error != nil else { return }
            // Not allowed: the Dock icon jumps once instead.
            Task { @MainActor in _ = NSApp.requestUserAttention(.informationalRequest) }
        }
    }

    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping @Sendable (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .list])
    }

    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping @Sendable () -> Void
    ) {
        Task { @MainActor in self.showWindow() }
        completionHandler()
    }

    /// Only a file name, never a way to another folder and never hidden.
    static func plainName(_ proposed: String) -> String {
        let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "-_. "))
        let characters = proposed.unicodeScalars.map { allowed.contains($0) ? Character($0) : "-" }
        let name = String(characters.suffix(100))
            .trimmingCharacters(in: CharacterSet(charactersIn: "-. "))
        return name.isEmpty ? "home-sweet-home.txt" : name
    }

    private func save(_ content: String, as name: String, over window: NSWindow?) {
        guard let window else { return }
        let panel = NSSavePanel()
        panel.nameFieldStringValue = name
        panel.canCreateDirectories = true
        panel.isExtensionHidden = false
        panel.beginSheetModal(for: window) { answer in
            guard answer == .OK, let file = panel.url else { return }
            self.write(content, to: file)
        }
        if let test {
            test.answer(panel) { self.write(content, to: test.file(named: name)) }
        }
    }

    private func write(_ content: String, to file: URL) {
        do {
            try Data(content.utf8).write(to: file, options: .atomic)
            test?.log("saved \(file.lastPathComponent)")
        } catch {
            NSAlert(error: error).runModal()
        }
    }
}
