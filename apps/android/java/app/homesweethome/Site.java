package app.homesweethome;

import java.util.LinkedHashMap;
import java.util.Map;

/** The files of the public build as a web site that exists only inside this app. */
final class Site {
    /**
     * Names under ".invalid" never exist on the internet (RFC 2606). Never change it: the entries of
     * the user belong to this address and would be gone under another one.
     */
    static final String ORIGIN = "https://home-sweet-home.invalid";
    static final String HOME = ORIGIN + "/";
    /** Served beside the build, and called by its first page before anything of the build runs. */
    static final String SCRIPT = "app/page.js";

    enum Link { WEB, CALL, NONE }

    /** One file: where it lies among the assets of the app, and what it is. */
    static final class Page {
        final String asset;
        final String type;

        private Page(String asset, String type) {
            this.asset = asset;
            this.type = type;
        }

        boolean isText() {
            return type.startsWith("text/") || type.endsWith("json") || type.endsWith("xml");
        }
    }

    private Site() {}

    /** Null for everything that is not a file of this site. */
    static Page find(String method, String url) {
        if (!"GET".equals(method) && !"HEAD".equals(method)) return null;
        if (url == null || !url.startsWith(HOME)) return null;
        String path = url.substring(HOME.length()).split("[?#]", 2)[0];
        if (path.isEmpty()) path = "index.html";
        if (!path.matches("[A-Za-z0-9][A-Za-z0-9_.-]*(/[A-Za-z0-9][A-Za-z0-9_.-]*)*")) return null;
        String type = type(path);
        if (type == null) return null;
        return new Page(path.equals(SCRIPT) ? path : "web/" + path, type);
    }

    private static String type(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "woff": return "font/woff";
            case "woff2": return "font/woff2";
            // The sound files.
            case "bin": return "application/octet-stream";
            case "webmanifest": return "application/manifest+json";
            default: return null;
        }
    }

    /** The page of the build, with page/page.js called first. */
    static String withScript(String html) {
        String head = "<head>";
        if (!html.contains(head)) throw new IllegalArgumentException("index.html has no <head>");
        return html.replace(head, head + "<script src=\"/" + SCRIPT + "\"></script>");
    }

    /** The headers for every file, from the `_headers` that the build writes. */
    static Map<String, String> headers(String file) {
        Map<String, String> found = new LinkedHashMap<>();
        boolean forAll = false;
        for (String line : file.split("\r?\n")) {
            if (!line.startsWith(" ")) {
                forAll = line.equals("/*");
            } else if (forAll) {
                int colon = line.indexOf(':');
                if (colon > 0) found.put(line.substring(0, colon).trim(), line.substring(colon + 1).trim());
            }
        }
        if (!found.containsKey("Content-Security-Policy")) {
            throw new IllegalArgumentException("_headers has no Content-Security-Policy");
        }
        return found;
    }

    /** What a tapped link opens outside of the app. */
    static Link link(String url) {
        if (url == null || url.startsWith(HOME) || url.equals(ORIGIN)) return Link.NONE;
        if (url.matches("https://[A-Za-z0-9.-]+(:[0-9]+)?([/?#]\\S*)?")) return Link.WEB;
        return url.matches("tel:\\+?[0-9]{2,15}") ? Link.CALL : Link.NONE;
    }

    /** "133.0.6943.137" is 133. 0 when there is nothing to read. */
    static int major(String version) {
        if (version == null || !version.matches("[0-9]{1,6}(\\..*)?")) return 0;
        return Integer.parseInt(version.split("\\.", 2)[0]);
    }
}
