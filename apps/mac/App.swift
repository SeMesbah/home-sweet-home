import AppKit
import Combine
import UniformTypeIdentifiers
import WebKit

@main
enum HomeSweetHome {
    @MainActor
    static func main() {
        let app = NSApplication.shared
        let delegate = AppDelegate()
        app.delegate = delegate
        // The application holds its delegate only weakly.
        withExtendedLifetime(delegate) { app.run() }
    }
}

/// The window, the menu bar, and what the page may do with them.
@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    static let name = "Home Sweet Home"
    private static let dark = NSColor(srgbRed: 42 / 255, green: 18 / 255, blue: 36 / 255, alpha: 1)

    private let messages = PageMessages()
    private let test = TestRun(arguments: CommandLine.arguments)
    private var window: NSWindow!
    private var web: WKWebView!
    private var titles: AnyCancellable?
    private var hidesAfterFullScreen = false
    private var crashedAt = Date.distantPast

    func applicationWillFinishLaunching(_ notification: Notification) {
        makeMenuBar()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let files: SiteFiles
        do {
            guard let folder = Bundle.main.url(forResource: "page", withExtension: nil) else {
                throw CocoaError(.fileNoSuchFile)
            }
            files = try SiteFiles(folder: folder)
        } catch {
            NSAlert(error: error).runModal()
            NSApp.terminate(nil)
            return
        }
        makeWindow(showing: files)
        messages.test = test
        messages.showWindow = { [weak self] in self?.showWindow() }
        messages.listenForAlerts()
        test?.begin(with: web, in: window, messages: messages)
        showWindow()
        web.load(URLRequest(url: Site.start))
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        !messages.sessionRuns
    }

    /// A click on the Dock icon.
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
        showWindow()
        return false
    }

    func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool { true }

    private func makeWindow(showing files: SiteFiles) {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(files, forURLScheme: Site.scheme)
        configuration.mediaTypesRequiringUserActionForPlayback = []
        let preferences = configuration.preferences
        preferences.isElementFullscreenEnabled = true
        // As in other browsers, the Tab key also stops at buttons.
        preferences.tabFocusesLinks = true
        // No foreign page is ever shown, so no address has to be looked up.
        preferences.isFraudulentWebsiteWarningEnabled = false
        if #available(macOS 14.0, *) { preferences.inactiveSchedulingPolicy = .none }
        messages.attach(to: configuration.userContentController)
        test?.prepare(configuration)

        web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsLinkPreview = false
        web.underPageBackgroundColor = Self.dark
        // An empty web view is white. The dark window shows until the house is there.
        web.alphaValue = 0

        window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1200, height: 780),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.delegate = self
        window.title = Self.name
        window.contentView = web
        window.minSize = NSSize(width: 480, height: 420)
        window.backgroundColor = Self.dark
        window.appearance = NSAppearance(named: .darkAqua)
        window.titlebarAppearsTransparent = true
        window.collectionBehavior = .fullScreenPrimary
        window.tabbingMode = .disallowed
        window.isReleasedWhenClosed = false
        window.isRestorable = false
        window.center()
        if test == nil {
            window.setFrameUsingName("Window")
            window.setFrameAutosaveName("Window")
        }

        titles = web.publisher(for: \.title).sink { [weak self] title in
            guard let self, let title, !title.isEmpty, title != self.window.title else { return }
            self.window.title = title
            self.test?.titleChanged()
        }
    }

    private func showWindow() {
        if window.isMiniaturized { window.deminiaturize(nil) }
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    private func openOutside(_ url: URL) {
        guard let scheme = url.scheme?.lowercased(), scheme == "https" || scheme == "tel" else {
            return
        }
        if let test {
            test.log("opened \(url.absoluteString)")
        } else {
            NSWorkspace.shared.open(url)
        }
    }
}

extension AppDelegate: NSWindowDelegate {
    func windowShouldClose(_ sender: NSWindow) -> Bool {
        guard messages.sessionRuns else { return true }
        if sender.styleMask.contains(.fullScreen) {
            hidesAfterFullScreen = true
            sender.toggleFullScreen(nil)
        } else {
            sender.orderOut(nil)
        }
        return false
    }

    func windowDidExitFullScreen(_ notification: Notification) {
        guard hidesAfterFullScreen else { return }
        hidesAfterFullScreen = false
        window.orderOut(nil)
    }
}

extension AppDelegate: WKNavigationDelegate, WKUIDelegate {
    /// The window shows the house and nothing else.
    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction
    ) async -> WKNavigationActionPolicy {
        guard let url = navigationAction.request.url else { return .cancel }
        if navigationAction.targetFrame?.isMainFrame == true, url == Site.start { return .allow }
        if navigationAction.navigationType == .linkActivated {
            openOutside(url)
        } else {
            test?.log("refused \(url.absoluteString)")
        }
        return .cancel
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        // A page that has just been loaded tells anew what runs.
        messages.follow(nil)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.alphaValue = 1
    }

    func webView(
        _ webView: WKWebView,
        didFailProvisionalNavigation navigation: WKNavigation!,
        withError error: any Error
    ) {
        test?.log("failed to load: \(error.localizedDescription)")
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        test?.log("the page crashed")
        // Not again and again, if it crashes at once.
        guard crashedAt.timeIntervalSinceNow < -10 else { return }
        crashedAt = Date()
        webView.load(URLRequest(url: Site.start))
    }

    /// The only file the page asks for is a backup.
    func webView(
        _ webView: WKWebView,
        runOpenPanelWith parameters: WKOpenPanelParameters,
        initiatedByFrame frame: WKFrameInfo
    ) async -> [URL]? {
        if let test { return [test.savedFile] }
        guard let window = webView.window else { return nil }
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.json]
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        let answer = await panel.beginSheetModal(for: window)
        return answer == .OK ? panel.urls : nil
    }
}

extension AppDelegate {
    private func makeMenuBar() {
        let bar = NSMenu()
        let window = menu("Window", [
            entry("Close", #selector(NSWindow.performClose(_:)), "w"),
            entry("Minimise", #selector(NSWindow.performMiniaturize(_:)), "m"),
            entry("Zoom", #selector(NSWindow.performZoom(_:))),
            entry("Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.control, .command]),
        ])
        bar.items = [
            menu(Self.name, [
                entry(
                    "About \(Self.name)",
                    #selector(NSApplication.orderFrontStandardAboutPanel(_:))
                ),
                .separator(),
                entry("Hide \(Self.name)", #selector(NSApplication.hide(_:)), "h"),
                entry(
                    "Hide Others",
                    #selector(NSApplication.hideOtherApplications(_:)), "h", [.option, .command]
                ),
                entry("Show All", #selector(NSApplication.unhideAllApplications(_:))),
                .separator(),
                entry("Quit \(Self.name)", #selector(NSApplication.terminate(_:)), "q"),
            ]),
            menu("Edit", [
                entry("Undo", Selector(("undo:")), "z"),
                entry("Redo", Selector(("redo:")), "z", [.shift, .command]),
                .separator(),
                entry("Cut", #selector(NSText.cut(_:)), "x"),
                entry("Copy", #selector(NSText.copy(_:)), "c"),
                entry("Paste", #selector(NSText.paste(_:)), "v"),
                entry("Select All", #selector(NSText.selectAll(_:)), "a"),
            ]),
            window,
        ]
        NSApp.mainMenu = bar
        NSApp.windowsMenu = window.submenu
    }

    private func menu(_ title: String, _ items: [NSMenuItem]) -> NSMenuItem {
        let menu = NSMenu(title: title)
        menu.items = items
        let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        item.submenu = menu
        return item
    }

    private func entry(
        _ title: String,
        _ action: Selector,
        _ key: String = "",
        _ modifiers: NSEvent.ModifierFlags = .command
    ) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: action, keyEquivalent: key)
        item.keyEquivalentModifierMask = modifiers
        return item
    }
}
