using System.Reflection;
using Microsoft.Web.WebView2.Core;

namespace HomeSweetHome;

/// The files of the public build, which lie inside the program.
static class Pages
{
    // Entries belong to this address. It must never change. ".example" can never be a real site.
    public const string Origin = "https://homesweethome.example";

    static readonly Assembly Program = typeof(Pages).Assembly;

    static readonly Dictionary<string, string> Files = Program.GetManifestResourceNames()
        .Where(name => name.StartsWith("site/"))
        .ToDictionary(name => name[4..].Replace('\\', '/'));

    // The same headers as online, from the block for all paths in `_headers`.
    static readonly string Headers = string.Join("\r\n", new StreamReader(Open(Files["/_headers"]))
        .ReadToEnd().Split('\n')
        .SkipWhile(line => line.Trim() != "/*").Skip(1)
        .TakeWhile(line => line.StartsWith("  "))
        .Select(line => line.Trim()));

    static Stream Open(string resource) => Program.GetManifestResourceStream(resource)!;

    public static void Answer(CoreWebView2 web, CoreWebView2WebResourceRequestedEventArgs e)
    {
        var path = new Uri(e.Request.Uri).AbsolutePath;
        if (path == "/") path = "/index.html";
        e.Response = e.Request.Method == "GET" && path != "/_headers" && Files.TryGetValue(path, out var file)
            ? web.Environment.CreateWebResourceResponse(
                Open(file), 200, "OK", $"Content-Type: {TypeOf(path)}\r\n{Headers}")
            : web.Environment.CreateWebResourceResponse(null, 404, "Not Found", Headers);
    }

    static string TypeOf(string path) => Path.GetExtension(path) switch
    {
        ".html" => "text/html; charset=utf-8",
        ".js" => "text/javascript; charset=utf-8",
        ".css" => "text/css; charset=utf-8",
        ".json" => "application/json",
        ".webmanifest" => "application/manifest+json",
        ".svg" => "image/svg+xml",
        ".png" => "image/png",
        ".woff" => "font/woff",
        ".woff2" => "font/woff2",
        _ => "application/octet-stream",
    };
}
