package app.homesweethome;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** Both notifications: the running session, and the alert when a phase begins. */
final class Notices {
    static final int SESSION = 1;
    private static final int ALERT = 2;
    private static final String SESSION_CHANNEL = "session";
    private static final String ALERT_CHANNEL = "alerts";

    private Notices() {}

    static void prepare(Context context) {
        NotificationChannel session = new NotificationChannel(
                SESSION_CHANNEL,
                context.getString(R.string.channel_session),
                NotificationManager.IMPORTANCE_LOW);
        session.setDescription(context.getString(R.string.channel_session_note));
        session.setShowBadge(false);
        // High, so that it shows on top of other apps.
        NotificationChannel alerts = new NotificationChannel(
                ALERT_CHANNEL,
                context.getString(R.string.channel_alerts),
                NotificationManager.IMPORTANCE_HIGH);
        alerts.setDescription(context.getString(R.string.channel_alerts_note));
        alerts.setSound(null, null);
        manager(context).createNotificationChannel(session);
        manager(context).createNotificationChannel(alerts);
    }

    /** `endsAt` is 0 while the session is paused. */
    static Notification session(Context context, String title, long endsAt, SoundRules.Off off) {
        Notification.Builder builder = basis(context, SESSION_CHANNEL, title)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(endsAt > 0);
        if (endsAt > 0) {
            builder.setWhen(endsAt).setUsesChronometer(true).setChronometerCountDown(true);
        }
        if (off != SoundRules.Off.NO) {
            builder.setContentText(context.getString(why(off)));
            builder.addAction(new Notification.Action.Builder(
                    null, context.getString(R.string.sound_on), SessionService.soundOn(context)).build());
        }
        if (Build.VERSION.SDK_INT >= 31) {
            builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        }
        return builder.build();
    }

    static int why(SoundRules.Off off) {
        return off == SoundRules.Off.UNPLUGGED ? R.string.unplugged : R.string.other_app;
    }

    static void show(Context context, int id, Notification notification) {
        manager(context).notify(id, notification);
    }

    static void alert(Context context, String title, String body) {
        show(context, ALERT, basis(context, ALERT_CHANNEL, title)
                .setContentText(body)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .build());
    }

    static void closeAlert(Context context) {
        manager(context).cancel(ALERT);
    }

    private static Notification.Builder basis(Context context, String channel, String title) {
        Intent open = new Intent(context, MainActivity.class)
                .setAction(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_LAUNCHER)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return new Notification.Builder(context, channel)
                .setSmallIcon(R.drawable.ic_house)
                .setColor(context.getColor(R.color.night))
                .setContentTitle(title)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(PendingIntent.getActivity(
                        context, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    }

    private static NotificationManager manager(Context context) {
        return context.getSystemService(NotificationManager.class);
    }
}
