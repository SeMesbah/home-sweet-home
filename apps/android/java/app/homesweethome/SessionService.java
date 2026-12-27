package app.homesweethome;

import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.IBinder;
import android.os.PowerManager;

/**
 * Keeps the app and its page alive while a session runs, also with the screen off. It counts
 * nothing itself. A foreground service may only start while the app is seen, so it stays from the
 * start of the session to its end, pauses included.
 */
public final class SessionService extends Service {
    private static final String SOUND_ON = "soundOn";
    /** The page tells the next phase right at the end of this one. After that, it is broken. */
    private static final long GRACE_MS = 10 * 60_000;
    private static final long LONGEST_MS = 12 * 60 * 60_000;

    private static String title;
    private static long endsAt;
    private static SoundRules.Off off = SoundRules.Off.NO;
    private static Runnable onSoundOn;
    private static SessionService running;

    private PowerManager.WakeLock awake;
    private int lastStart;

    static void show(Context context, String newTitle, long newEndsAt) {
        title = newTitle;
        endsAt = newEndsAt;
        if (running != null) {
            running.refresh();
            return;
        }
        try {
            context.startForegroundService(new Intent(context, SessionService.class));
        } catch (IllegalStateException inBackground) {
            // Only when nobody sees the app. The page goes on as long as Android lets it.
        }
    }

    static void end() {
        title = null;
        if (running != null) running.stop();
    }

    static boolean hasSession() {
        return title != null;
    }

    static void soundIsOff(SoundRules.Off why) {
        if (off == why) return;
        off = why;
        refreshNotice();
    }

    static void onSoundOn(Runnable action) {
        onSoundOn = action;
    }

    static PendingIntent soundOn(Context context) {
        Intent intent = new Intent(context, SessionService.class).setAction(SOUND_ON);
        return PendingIntent.getService(context, 0, intent, PendingIntent.FLAG_IMMUTABLE);
    }

    /** Also right after the user allowed notifications, because the first one was dropped. */
    static void refreshNotice() {
        if (running != null && title != null) running.refresh();
    }

    @Override
    public void onCreate() {
        awake = getSystemService(PowerManager.class)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "HomeSweetHome:session");
        awake.setReferenceCounted(false);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        lastStart = startId;
        if (intent != null && SOUND_ON.equals(intent.getAction())) {
            if (onSoundOn != null) onSoundOn.run();
            if (running == null) stopSelf(startId);
            return START_NOT_STICKY;
        }
        // Android demands the notification even when the session has ended in the meantime.
        String shown = title == null ? getString(R.string.app_name) : title;
        startForeground(
                Notices.SESSION,
                Notices.session(this, shown, endsAt, off),
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        running = this;
        if (title == null) stop();
        else stayAwake();
        return START_NOT_STICKY;
    }

    private void refresh() {
        Notices.show(this, Notices.SESSION, Notices.session(this, title, endsAt, off));
        stayAwake();
    }

    private void stayAwake() {
        if (endsAt == 0) {
            letSleep();
            return;
        }
        long left = Math.max(0, endsAt - System.currentTimeMillis());
        awake.acquire(Math.min(LONGEST_MS, left + GRACE_MS));
    }

    private void letSleep() {
        if (awake.isHeld()) awake.release();
    }

    private void stop() {
        running = null;
        letSleep();
        stopForeground(STOP_FOREGROUND_REMOVE);
        // Not while another start is on its way: Android ends an app whose service never answers one.
        stopSelf(lastStart);
    }

    /** Swiped away: the page is gone, and brings its session back when the app is opened again. */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        title = null;
        stop();
    }

    @Override
    public void onDestroy() {
        if (running == this) running = null;
        letSleep();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
