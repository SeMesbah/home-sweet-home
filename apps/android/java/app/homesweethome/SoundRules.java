package app.homesweethome;

/** When the page may be heard. Knows nothing of Android, `Sound` tells it what happens. */
final class SoundRules {
    enum Off { NO, UNPLUGGED, OTHER_APP }

    /** The page plays something that can be heard. It says so again after every time it was held. */
    private boolean audible;
    /** Nobody sees the app and no session runs. */
    private boolean away;
    /** For a while: a call, an alarm, a voice message. */
    private boolean interrupted;
    /** Until the user asks for sound again. */
    private Off off = Off.NO;

    boolean mayPlay() {
        return !away && !interrupted && off == Off.NO;
    }

    /** Whether other apps should make room. With silence chosen, their music just goes on. */
    boolean wantsFocus() {
        return audible && !away && off == Off.NO;
    }

    Off off() {
        return off;
    }

    void audible(boolean now) {
        audible = now;
    }

    void away(boolean now) {
        away = now;
    }

    void interrupted(boolean now) {
        interrupted = now;
    }

    void otherAppPlays() {
        interrupted = false;
        if (off == Off.NO) off = Off.OTHER_APP;
        audible = false;
    }

    void unplugged() {
        if (!audible || away) return;
        off = Off.UNPLUGGED;
        audible = false;
    }

    /** The user pressed something that brings sound. */
    void wanted() {
        off = Off.NO;
    }

    /** The session is over, so nobody has to be asked about its sound. */
    void ended() {
        off = Off.NO;
    }
}
