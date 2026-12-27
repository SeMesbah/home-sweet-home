package app.homesweethome;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.os.Build;
import java.io.File;
import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.List;

/** Remembers why the app stopped, so that the next start can show it. It never leaves the phone. */
final class Stops {
    private static final int LONGEST = 3000;
    private static boolean listening;

    private Stops() {}

    /** Before anything else, so that nothing can go wrong unseen. */
    static void listen(Context context) {
        if (listening) return;
        listening = true;
        File file = file(context);
        Thread.UncaughtExceptionHandler android = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, error) -> {
            try {
                StringWriter words = new StringWriter();
                error.printStackTrace(new PrintWriter(words, true));
                Files.write(file.toPath(), words.toString().getBytes(StandardCharsets.UTF_8));
            } catch (IOException | RuntimeException unwritten) {
                // Then the app only stops, as it would have done anyway.
            }
            if (android != null) android.uncaughtException(thread, error);
        });
    }

    /** Why the app stopped the last time. Null when it did not, or when it was already told. */
    static String last(Context context) {
        File file = file(context);
        String why = null;
        try {
            if (file.exists()) why = new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8);
            Files.deleteIfExists(file.toPath());
        } catch (IOException | RuntimeException unread) {
            // Below: what Android knows.
        }
        if (why == null && Build.VERSION.SDK_INT >= 30) why = known(context);
        return why == null || why.length() <= LONGEST ? why : why.substring(0, LONGEST);
    }

    /** Crashes outside of Java, and an app that hung: only Android itself knows of those. */
    private static String known(Context context) {
        List<ApplicationExitInfo> ends = context.getSystemService(ActivityManager.class)
                .getHistoricalProcessExitReasons(context.getPackageName(), 0, 8);
        for (ApplicationExitInfo end : ends) {
            // The page has processes of its own, and HouseView hears when they end.
            if (!context.getPackageName().equals(end.getProcessName())) continue;
            var told = context.getSharedPreferences("stops", Context.MODE_PRIVATE);
            if (told.getLong("told", 0) == end.getTimestamp()) return null;
            told.edit().putLong("told", end.getTimestamp()).apply();
            return switch (end.getReason()) {
                case ApplicationExitInfo.REASON_CRASH,
                        ApplicationExitInfo.REASON_CRASH_NATIVE,
                        ApplicationExitInfo.REASON_ANR,
                        ApplicationExitInfo.REASON_INITIALIZATION_FAILURE ->
                    "Reason " + end.getReason() + ", status " + end.getStatus()
                            + ", memory " + end.getPss() / 1024 + " MB\n" + end.getDescription();
                default -> null;
            };
        }
        return null;
    }

    private static File file(Context context) {
        return new File(context.getFilesDir(), "stopped.txt");
    }
}
