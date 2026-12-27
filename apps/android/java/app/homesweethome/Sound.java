package app.homesweethome;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;

/** Shares the speaker with calls and other apps. `SoundRules` decides, this asks Android. */
final class Sound extends BroadcastReceiver implements AudioManager.OnAudioFocusChangeListener {
    interface Page {
        void hold(boolean hold);

        void onSettled();
    }

    final SoundRules rules = new SoundRules();
    private final Context context;
    private final Page page;
    private final AudioManager manager;
    /** Android lowers the sound by itself while a short message plays. */
    private final AudioFocusRequest request;
    private boolean hasFocus;
    private boolean held;
    /** What Android still had on its way when the app closed must find nothing to do. */
    private boolean closed;

    Sound(Context context, Page page) {
        this.context = context;
        this.page = page;
        manager = context.getSystemService(AudioManager.class);
        request = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build())
                .setAcceptsDelayedFocusGain(true)
                .setOnAudioFocusChangeListener(this)
                .build();
        context.registerReceiver(this, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
    }

    /** Call after every change of the rules. */
    void settle() {
        if (closed) return;
        if (rules.wantsFocus() && !hasFocus) {
            int answer = manager.requestAudioFocus(request);
            hasFocus = answer != AudioManager.AUDIOFOCUS_REQUEST_FAILED;
            // During a call the sound waits until Android gives it.
            rules.interrupted(answer == AudioManager.AUDIOFOCUS_REQUEST_DELAYED);
        } else if (!rules.wantsFocus() && hasFocus) {
            manager.abandonAudioFocusRequest(request);
            hasFocus = false;
            rules.interrupted(false);
        }
        if (held == rules.mayPlay()) {
            held = !held;
            page.hold(held);
        }
        SessionService.soundIsOff(rules.off());
        page.onSettled();
    }

    boolean isHeld() {
        return held;
    }

    @Override
    public void onAudioFocusChange(int change) {
        if (change == AudioManager.AUDIOFOCUS_GAIN) rules.interrupted(false);
        else if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) rules.interrupted(true);
        else if (change == AudioManager.AUDIOFOCUS_LOSS) rules.otherAppPlays();
        else return;
        settle();
    }

    /** The headphones were pulled out or went away. */
    @Override
    public void onReceive(Context receiverContext, Intent intent) {
        if (!AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) return;
        rules.unplugged();
        settle();
    }

    void close() {
        closed = true;
        context.unregisterReceiver(this);
        manager.abandonAudioFocusRequest(request);
    }
}
