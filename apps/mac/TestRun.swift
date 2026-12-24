import AppKit
import WebKit

/// `--test <script> <folder>`, for apps/mac/test: runs a script inside the page and writes down what
/// it finds. The run has a store of its own, so a script never sees anybody's entries.
@MainActor
final class TestRun: NSObject, WKScriptMessageHandlerWithReply {
    private static let store = UUID(uuidString: "5B0C7A52-3E0B-4B7E-9F43-6B1D2C8E4A10")!
    private static let longestRun: Double = 420

    private let script: String
    private let folder: URL
    private(set) var savedFile: URL
    private var notes: [[String: Any]] = []
    private var events: [String] = []
    private var finished = false
    private var changedAt = Date()
    private var longestGap = 0.0
    private weak var web: WKWebView?
    private weak var window: NSWindow?
    private weak var messages: PageMessages?

    /// Nil in normal use.
    init?(arguments: [String]) {
        guard arguments.count == 4, arguments[1] == "--test",
              let script = try? String(contentsOfFile: arguments[2], encoding: .utf8)
        else { return nil }
        let folder = URL(fileURLWithPath: arguments[3], isDirectory: true)
        self.script = script
        self.folder = folder
        savedFile = folder
        super.init()
    }

    func prepare(_ configuration: WKWebViewConfiguration) {
        guard #available(macOS 14.0, *) else { fatalError("The test needs macOS 14") }
        configuration.websiteDataStore = WKWebsiteDataStore(forIdentifier: Self.store)
        let controller = configuration.userContentController
        controller.addScriptMessageHandler(self, contentWorld: .page, name: "test")
        controller.addUserScript(
            WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )
    }

    func begin(with web: WKWebView, in window: NSWindow, messages: PageMessages) {
        self.web = web
        self.window = window
        self.messages = messages
        Task {
            await self.pause(Self.longestRun)
            self.log("the run took too long")
            exit(2)
        }
    }

    func log(_ event: String) {
        events.append(event)
        write()
    }

    func titleChanged() {
        longestGap = max(longestGap, Date().timeIntervalSince(changedAt))
        changedAt = Date()
    }

    func file(named name: String) -> URL {
        savedFile = folder.appendingPathComponent(name)
        return savedFile
    }

    /// Nobody is there to press "Save", so the panel is only looked at.
    func answer(_ panel: NSSavePanel, then save: @escaping () -> Void) {
        Task {
            await self.pause(2)
            self.log("panel \(panel.isVisible ? "shown" : "missing") for \(panel.nameFieldStringValue)")
            panel.cancel(nil)
            await self.pause(1)
            if let sheet = self.window?.attachedSheet {
                self.log("panel stays open")
                self.window?.endSheet(sheet, returnCode: .cancel)
            }
            save()
        }
    }

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage
    ) async -> (Any?, String?) {
        guard let command = message.body as? [String: Any], let action = command["do"] as? String
        else { return (nil, "No command") }
        let name = command["name"] as? String ?? "unnamed"
        switch action {
        case "note":
            notes.append([
                "name": name,
                "result": command["result"] as? String ?? "failed",
                "detail": command["detail"] as? String ?? "",
            ])
            write()
        case "wait":
            longestGap = 0
            changedAt = Date()
            await pause(command["seconds"] as? Double ?? 1)
            titleChanged()
            return (longestGap, nil)
        case "click":
            click(x: command["x"] as? Double ?? 0, y: command["y"] as? Double ?? 0)
        case "snapshot":
            if let problem = await snapshot(name) { return (nil, problem) }
        case "close":
            window?.performClose(nil)
        case "reopen":
            _ = NSApp.delegate?.applicationShouldHandleReopen?(NSApp, hasVisibleWindows: false)
        case "state":
            let state: [String: Any] = [
                "visible": window?.isVisible ?? false,
                "title": window?.title ?? "",
                "sessionRuns": messages?.sessionRuns ?? false,
                "events": events,
            ]
            return (state, nil)
        case "finish":
            finished = true
            write()
            // Without a session, closing the window quits the app.
            window?.performClose(nil)
            await pause(10)
            log("still running after its window was closed")
            exit(3)
        default:
            return (nil, "Unknown command \(action)")
        }
        return (true, nil)
    }

    private func pause(_ seconds: Double) async {
        try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
    }

    /// A real click. One made by a script would not count as the user's.
    private func click(x: Double, y: Double) {
        guard let web, let window = web.window else { return }
        let place = web.convert(NSPoint(x: x, y: y), to: nil)
        func event(_ type: NSEvent.EventType, pressure: Float) -> NSEvent? {
            NSEvent.mouseEvent(
                with: type, location: place, modifierFlags: [],
                timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber,
                context: nil, eventNumber: 0, clickCount: 1, pressure: pressure
            )
        }
        if let down = event(.leftMouseDown, pressure: 1) { web.mouseDown(with: down) }
        if let up = event(.leftMouseUp, pressure: 0) { web.mouseUp(with: up) }
    }

    /// Returns what went wrong.
    private func snapshot(_ name: String) async -> String? {
        guard let web else { return "No page" }
        do {
            let image = try await web.takeSnapshot(configuration: nil)
            guard let tiff = image.tiffRepresentation,
                  let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:])
            else { return "No picture" }
            try png.write(to: folder.appendingPathComponent("\(name).png"))
            return nil
        } catch {
            return error.localizedDescription
        }
    }

    private func write() {
        let results: [String: Any] = ["finished": finished, "events": events, "notes": notes]
        let options: JSONSerialization.WritingOptions = [.prettyPrinted, .sortedKeys]
        let file = folder.appendingPathComponent("results.json")
        try? JSONSerialization.data(withJSONObject: results, options: options).write(to: file)
    }
}
