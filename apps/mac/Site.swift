import WebKit

enum Site {
    /// Entries belong to this address. It must never change. Nothing listens there: the app
    /// answers itself. WebKit treats every "localhost" as secure, so the page misses nothing.
    static let scheme = "homesweethome"
    static let host = "localhost"
    static let start = URL(string: "\(scheme)://\(host)/")!
}

/// Answers the page with the files of the public build, which lie inside the app.
@MainActor
final class SiteFiles: NSObject, WKURLSchemeHandler {
    private static let types = [
        "html": "text/html; charset=utf-8",
        "js": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "webmanifest": "application/manifest+json",
        "svg": "image/svg+xml",
        "png": "image/png",
        "woff": "font/woff",
        "woff2": "font/woff2",
        // The sound files.
        "bin": "application/octet-stream",
    ]

    /// Every address there is. A path that tries to lead elsewhere is simply not among them.
    private let files: [String: URL]
    private let headers: [String: String]

    init(folder: URL) throws {
        var files: [String: URL] = [:]
        for path in try FileManager.default.subpathsOfDirectory(atPath: folder.path) {
            let file = folder.appendingPathComponent(path)
            if Self.types[file.pathExtension] != nil { files["/" + path] = file }
        }
        files["/"] = files["/index.html"]
        let rules = folder.appendingPathComponent("_headers")
        let headers = Self.headersForEveryPath(try String(contentsOf: rules, encoding: .utf8))
        guard files["/"] != nil, headers["Content-Security-Policy"] != nil else {
            throw CocoaError(.fileReadCorruptFile)
        }
        self.files = files
        self.headers = headers
        super.init()
    }

    /// The same headers as online: the indented lines under `/*`.
    private static func headersForEveryPath(_ rules: String) -> [String: String] {
        let lines = rules.split(whereSeparator: \.isNewline)
        let block = lines.drop(while: { $0 != "/*" }).dropFirst().prefix(while: { $0.hasPrefix("  ") })
        var headers: [String: String] = [:]
        for line in block {
            guard let colon = line.firstIndex(of: ":") else { continue }
            let name = line[..<colon].trimmingCharacters(in: .whitespaces)
            headers[name] = line[line.index(after: colon)...].trimmingCharacters(in: .whitespaces)
        }
        return headers
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: any WKURLSchemeTask) {
        let request = urlSchemeTask.request
        guard let url = request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }
        var headers = self.headers
        var body = Data()
        var status = 404
        if request.httpMethod == "GET", url.host == Site.host, url.port == nil,
           let path = URLComponents(url: url, resolvingAgainstBaseURL: false)?.percentEncodedPath,
           let file = files[path],
           let data = try? Data(contentsOf: file) {
            headers["Content-Type"] = Self.types[file.pathExtension]
            body = data
            status = 200
        }
        headers["Content-Length"] = String(body.count)
        guard let response = HTTPURLResponse(
            url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers
        ) else {
            urlSchemeTask.didFailWithError(URLError(.badServerResponse))
            return
        }
        // All in one go, so the task cannot be stopped in between.
        urlSchemeTask.didReceive(response)
        if !body.isEmpty { urlSchemeTask.didReceive(body) }
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: any WKURLSchemeTask) {}
}
