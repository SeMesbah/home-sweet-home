package app.homesweethome;

import java.util.Map;

/**
 * What the page tells the app. The first four kinds are the contract of src/app/host.ts, the last
 * two come from page/page.js. Whatever does not fit exactly is dropped.
 */
final class Message {
    enum Kind { SESSION, ALERT, CLOSE_ALERT, SAVE, AUDIBLE, SOUND_WANTED }

    static final int LONGEST_FILE = 64 * 1024 * 1024;
    private static final int LONGEST_LINE = 200;

    final Kind kind;
    /** Of a session or an alert. Null in SESSION: nothing runs. */
    String title;
    String body;
    /** When the phase ends, or 0 while it is paused. */
    long endsAt;
    String name;
    String mime;
    String content;
    boolean audible;

    private Message(Kind kind) {
        this.kind = kind;
    }

    /** Null for anything that is not one of the messages above. */
    static Message read(String json) {
        if (json == null || json.length() > LONGEST_FILE) return null;
        try {
            return Json.parse(json) instanceof Map<?, ?> map ? read(map) : null;
        } catch (IllegalArgumentException notJson) {
            return null;
        }
    }

    private static Message read(Map<?, ?> from) {
        if (!(from.get("type") instanceof String type)) return null;
        switch (type) {
            case "session": return session(from);
            case "alert": {
                Message alert = new Message(Kind.ALERT);
                alert.title = line(from.get("title"));
                alert.body = line(from.get("body"));
                return alert.title == null || alert.body == null ? null : alert;
            }
            case "closeAlert": return new Message(Kind.CLOSE_ALERT);
            case "save": {
                Message save = new Message(Kind.SAVE);
                save.name = fileName(from.get("name"));
                save.mime = mime(from.get("mime"));
                save.content = from.get("content") instanceof String content ? content : null;
                return save.name == null || save.mime == null || save.content == null ? null : save;
            }
            case "audible": {
                if (!(from.get("on") instanceof Boolean on)) return null;
                Message audible = new Message(Kind.AUDIBLE);
                audible.audible = on;
                return audible;
            }
            case "soundWanted": return new Message(Kind.SOUND_WANTED);
            default: return null;
        }
    }

    private static Message session(Map<?, ?> from) {
        Message message = new Message(Kind.SESSION);
        if (!from.containsKey("session")) return null;
        Object session = from.get("session");
        if (session == null) return message;
        if (!(session instanceof Map<?, ?> map) || !map.containsKey("endsAt")) return null;
        message.title = line(map.get("title"));
        if (message.title == null) return null;
        Object endsAt = map.get("endsAt");
        if (endsAt == null) return message;
        // Up to the largest whole number that JavaScript knows.
        if (!(endsAt instanceof Double at) || !(at >= 1 && at <= 9007199254740991d)) return null;
        message.endsAt = at.longValue();
        return message;
    }

    /** One line to show, without anything that could turn or break it. */
    private static String line(Object value) {
        if (!(value instanceof String text)) return null;
        String clean = text.replaceAll("[\\s\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}]+", " ").trim();
        if (clean.isEmpty()) return null;
        return clean.length() > LONGEST_LINE ? clean.substring(0, LONGEST_LINE) : clean;
    }

    /** The two kinds of files that the page writes. */
    private static String mime(Object value) {
        return "application/json".equals(value) || "text/csv".equals(value) ? (String) value : null;
    }

    private static String fileName(Object value) {
        return value instanceof String name && name.matches("[A-Za-z0-9][A-Za-z0-9_-]{0,99}\\.(json|csv)")
                ? name
                : null;
    }
}
