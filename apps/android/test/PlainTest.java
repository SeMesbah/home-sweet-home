package app.homesweethome;

import java.util.Map;

/** Run by check.mjs with plain java: everything of the app that needs no phone. */
public final class PlainTest {
    private static int failed;

    private static void is(String what, Object found, Object wanted) {
        if (wanted == null ? found == null : wanted.equals(found)) return;
        failed++;
        System.out.println("FAILED " + what + ": " + found + " instead of " + wanted);
    }

    public static void main(String[] args) {
        json();
        messages();
        site();
        sound();
        if (failed > 0) System.exit(1);
        System.out.println("plain Java tests passed");
    }

    private static void json() {
        is("nested", String.valueOf(Json.parse(" {\"a\":[1,-2.5e1,true,null,{}],\"b\":\"\\u00e4\\n\\\\\"} ")),
                "{a=[1.0, -25.0, true, null, {}], b=\u00e4\n\\}");
        for (String wrong : new String[] {
            "", "{", "{\"a\"}", "{\"a\":1,}", "[1 2]", "01", "1.", "+1", "NaN", "\"a", "\"\\x\"", "\"\\u12g4\"", "\"\n\"", "{} {}",
            "nul", "{a:1}", "[[[[[[[[[[1]]]]]]]]]]",
        }) {
            try {
                is("refuses " + wrong, Json.parse(wrong), "an exception");
            } catch (IllegalArgumentException expected) {
                // as wanted
            }
        }
    }

    private static String kind(String json) {
        Message message = Message.read(json);
        return message == null ? null : message.kind.name();
    }

    private static void messages() {
        Message focus = Message.read("{\"type\":\"session\",\"session\":{\"title\":\"Focus\",\"endsAt\":1798000000000}}");
        is("title", focus.title, "Focus");
        is("end", focus.endsAt, 1798000000000L);
        Message paused = Message.read("{\"type\":\"session\",\"session\":{\"title\":\"Paused\",\"endsAt\":null}}");
        is("paused title", paused.title, "Paused");
        is("paused end", paused.endsAt, 0L);
        Message over = Message.read("{\"type\":\"session\",\"session\":null}");
        is("over", over.kind, Message.Kind.SESSION);
        is("over has no title", over.title, null);
        Message alert = Message.read("{\"type\":\"alert\",\"title\":\"Time\\nto\\u202e rest\",\"body\":\"Look away.\"}");
        is("one line", alert.title, "Time to rest");
        Message save = Message.read(
                "{\"type\":\"save\",\"name\":\"home-sweet-home-backup-2026-12-24.json\",\"mime\":\"application/json\",\"content\":\"{\\\"a\\\":\\\"\u00e4\\\"}\"}");
        is("content", save.content, "{\"a\":\"\u00e4\"}");
        is("close", kind("{\"type\":\"closeAlert\"}"), "CLOSE_ALERT");
        is("audible", Message.read("{\"type\":\"audible\",\"on\":true}").audible, true);
        is("wanted", kind("{\"type\":\"soundWanted\"}"), "SOUND_WANTED");
        for (String wrong : new String[] {
            null, "", "null", "[]", "{}", "{\"type\":5}", "{\"type\":\"open\"}",
            "{\"type\":\"session\"}", "{\"type\":\"session\",\"session\":{}}", "{\"type\":\"session\",\"session\":5}",
            "{\"type\":\"session\",\"session\":{\"title\":\"Focus\"}}",
            "{\"type\":\"session\",\"session\":{\"title\":\"Focus\",\"endsAt\":-5}}",
            "{\"type\":\"session\",\"session\":{\"title\":\"Focus\",\"endsAt\":1e300}}",
            "{\"type\":\"session\",\"session\":{\"title\":\"Focus\",\"endsAt\":\"5\"}}",
            "{\"type\":\"session\",\"session\":{\"title\":\"\",\"endsAt\":null}}",
            "{\"type\":\"alert\",\"title\":\"a\"}", "{\"type\":\"audible\",\"on\":1}",
            save("../a.json", "text/csv"), save("a/b.json", "text/csv"), save(".json", "text/csv"),
            save("a.apk", "text/csv"), save("a.json.exe", "text/csv"), save("a.csv", "text/html"),
            "{\"type\":\"save\",\"name\":\"a.csv\",\"mime\":\"text/csv\"}",
        }) {
            is("refuses " + wrong, kind(wrong), null);
        }
        is("takes csv", kind(save("a.csv", "text/csv")), "SAVE");
    }

    private static String save(String name, String mime) {
        return "{\"type\":\"save\",\"name\":\"" + name + "\",\"mime\":\"" + mime + "\",\"content\":\"\"}";
    }

    private static String file(String path) {
        Site.Page page = Site.find("GET", Site.ORIGIN + path);
        return page == null ? null : page.asset + " " + page.type;
    }

    private static void site() {
        is("home", file("/"), "web/index.html text/html");
        is("query", file("/?a=1#b"), "web/index.html text/html");
        is("script", file("/assets/index-B_x-1.js"), "web/assets/index-B_x-1.js text/javascript");
        is("font", file("/assets/a.woff2"), "web/assets/a.woff2 font/woff2");
        is("sound", file("/assets/a.bin"), "web/assets/a.bin application/octet-stream");
        is("own script", file("/app/page.js"), "app/page.js text/javascript");
        for (String path : new String[] {
            "", ".evil.com/", "/../app/page.js", "/assets/../index.html", "/%2e%2e/a.js", "//a.js", "/_headers", "/a.exe", "/assets/", "/a\\b.js",
        }) {
            is("refuses " + path, file(path), null);
        }
        is("refuses POST", Site.find("POST", Site.HOME), null);
        is("refuses others", Site.find("GET", "https://example.com/"), null);
        is("refuses http", Site.find("GET", "http://home-sweet-home.invalid/"), null);

        is("web link", Site.link("https://example.com/a?b=c"), Site.Link.WEB);
        is("call", Site.link("tel:0800123"), Site.Link.CALL);
        for (String url : new String[] {
            null, Site.HOME, Site.ORIGIN, "http://example.com/", "intent://a#Intent;end", "file:///a", "javascript:1", "tel:*21*5#", "sms:5",
            "https://", "https://a b.com/", "content://a/b",
        }) {
            is("no link " + url, Site.link(url), Site.Link.NONE);
        }

        Map<String, String> headers = Site.headers(
                "/*\n  Content-Security-Policy: default-src 'self'; img-src data:\n  X-A: b\n/sw.js\n  Cache-Control: no-cache\n");
        is("headers", headers.toString(), "{Content-Security-Policy=default-src 'self'; img-src data:, X-A=b}");
        is("script first", Site.withScript("<head><script>"), "<head><script src=\"/app/page.js\"></script><script>");
        is("version", Site.major("133.0.6943.137"), 133);
        is("no version", Site.major("beta"), 0);
    }

    private static void sound() {
        SoundRules rules = new SoundRules();
        is("silence leaves other apps alone", rules.wantsFocus(), false);
        rules.audible(true);
        is("sound asks for room", rules.wantsFocus(), true);
        rules.interrupted(true);
        is("waits during a call", rules.mayPlay(), false);
        is("and wants to go on", rules.wantsFocus(), true);
        rules.interrupted(false);
        is("goes on after it", rules.mayPlay(), true);
        rules.otherAppPlays();
        is("gives way", rules.mayPlay() || rules.wantsFocus(), false);
        is("says why", rules.off(), SoundRules.Off.OTHER_APP);
        rules.unplugged();
        is("was silent already", rules.off(), SoundRules.Off.OTHER_APP);
        rules.wanted();
        is("comes back when asked", rules.mayPlay(), true);
        rules.audible(true);
        rules.unplugged();
        is("unplugged", rules.off(), SoundRules.Off.UNPLUGGED);
        rules.ended();
        is("nothing to ask after the end", rules.off(), SoundRules.Off.NO);
        rules.audible(true);
        rules.away(true);
        is("silent when away", rules.mayPlay() || rules.wantsFocus(), false);
        rules.away(false);
        is("and back", rules.mayPlay() && rules.wantsFocus(), true);
    }
}
