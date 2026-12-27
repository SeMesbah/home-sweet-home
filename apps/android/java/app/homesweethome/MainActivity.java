package app.homesweethome;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.DocumentsContract;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** The one window of the app: the page, and everything the page needs from the phone. */
public final class MainActivity extends Activity implements HouseView.Owner, Sound.Page {
    /** What the page is built for (build.target of Vite). */
    private static final int OLDEST_WEBVIEW = 111;
    /** From these versions on WebView itself tells the page about bars and notch, and the keyboard. */
    private static final int WEBVIEW_KNOWS_BARS = 136;
    private static final int WEBVIEW_KNOWS_KEYBOARD = 139;

    private static final int OPEN_FILE = 1;
    private static final int SAVE_FILE = 2;
    private static final int ALLOW_NOTICES = 3;
    private static final long BACK_ANSWER_MS = 500;
    /** Long enough for the page to load and to tell about a session that it brought back. */
    private static final long SESSION_ANSWER_MS = 15_000;
    private static final long CRASH_LOOP_MS = 10_000;

    private final Handler later = new Handler(Looper.getMainLooper());
    private final Runnable noSessionCameBack = () -> endSession();

    private FrameLayout root;
    private int webViewVersion;
    private HouseView house;
    private Sound sound;
    private boolean seen;
    private long loadedAt;
    private boolean askedForNotices;
    private SoundRules.Off askedAbout = SoundRules.Off.NO;
    private AlertDialog question;
    private String unsaved;
    private ValueCallback<Uri[]> chosenFile;
    private View fullScreen;
    private WebChromeClient.CustomViewCallback leaveFullScreen;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Stops.listen(this);
        // Before every other step, because any of them may be what stops the app.
        String stopped = Stops.last(this);
        if (stopped == null) begin();
        else tellStop(stopped);
    }

    private void begin() {
        root = new FrameLayout(this);
        setContentView(root);
        fillWindow();
        listenForBack();
        Notices.prepare(this);

        PackageInfo webView = WebView.getCurrentWebViewPackage();
        webViewVersion = webView == null ? 0 : Site.major(webView.versionName);
        if (webViewVersion < OLDEST_WEBVIEW) {
            tell(R.string.old_webview);
            return;
        }
        sound = new Sound(this, this);
        SessionService.onSoundOn(this::turnSoundOn);
        openHouse();
    }

    /** What happened, for a photo, and a way on into the house. */
    private void tellStop(String why) {
        int margin = Math.round(24 * getResources().getDisplayMetrics().density);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(margin, margin, margin, margin);
        TextView text = new TextView(this);
        text.setTextSize(18);
        text.setText(R.string.stopped);
        Button open = new Button(this);
        open.setText(R.string.open_house);
        TextView details = new TextView(this);
        details.setTextSize(11);
        details.setTextIsSelectable(true);
        details.setText(getString(R.string.stopped_details, Build.MANUFACTURER + " " + Build.MODEL,
                Build.VERSION.RELEASE, webViewName(), why));
        page.addView(text);
        page.addView(open);
        page.addView(details);
        ScrollView all = new ScrollView(this);
        all.setFitsSystemWindows(true);
        all.addView(page);
        setContentView(all);
        open.setOnClickListener(pressed -> {
            begin();
            if (sound != null) settle();
        });
    }

    private static String webViewName() {
        try {
            PackageInfo webView = WebView.getCurrentWebViewPackage();
            return webView == null ? "none" : webView.packageName + " " + webView.versionName;
        } catch (RuntimeException broken) {
            return broken.toString();
        }
    }

    private void openHouse() {
        loadedAt = SystemClock.elapsedRealtime();
        house = new HouseView(this, this);
        root.addView(house, 0, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        house.requestFocus();
    }

    /** Plain words instead of the house. */
    private void tell(int message) {
        TextView text = new TextView(this);
        int margin = Math.round(32 * getResources().getDisplayMetrics().density);
        text.setPadding(margin, margin, margin, margin);
        text.setGravity(Gravity.CENTER);
        text.setTextSize(18);
        text.setText(message);
        root.addView(text);
    }

    @Override
    protected void onStart() {
        super.onStart();
        seen = true;
        if (sound == null) return;
        // The page crashed while nobody looked and nothing ran.
        if (house == null) openHouse();
        settle();
    }

    @Override
    protected void onStop() {
        seen = false;
        if (sound != null) settle();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        later.removeCallbacksAndMessages(null);
        if (sound != null) {
            endSession();
            SessionService.onSoundOn(null);
            sound.close();
            sound = null;
        }
        if (question != null) question.dismiss();
        if (house != null) house.destroy();
        house = null;
        super.onDestroy();
    }

    /** Without a session the app falls silent and rests as soon as nobody sees it. */
    private void settle() {
        boolean away = !seen && !SessionService.hasSession();
        sound.rules.away(away);
        sound.settle();
        if (house != null) {
            if (away) house.onPause();
            else house.onResume();
        }
    }

    @Override
    public void hold(boolean hold) {
        if (house != null) house.hold(hold);
    }

    private void turnSoundOn() {
        sound.rules.wanted();
        settle();
    }

    /** Asks once each time the sound went off, as soon as the app is seen. */
    @Override
    public void onSettled() {
        SoundRules.Off off = sound.rules.off();
        if (off == SoundRules.Off.NO) {
            askedAbout = off;
            if (question != null) question.dismiss();
            question = null;
            return;
        }
        if (!seen || off == askedAbout) return;
        askedAbout = off;
        if (question != null) question.dismiss();
        question = new AlertDialog.Builder(this)
                .setMessage(Notices.why(off))
                .setPositiveButton(R.string.sound_on, (dialog, which) -> turnSoundOn())
                .setNegativeButton(R.string.sound_stays_off, null)
                .show();
    }

    // What the page tells

    @Override
    public void onMessage(Message message) {
        if (sound == null) return;
        switch (message.kind) {
            case SESSION -> {
                later.removeCallbacks(noSessionCameBack);
                if (message.title == null) {
                    endSession();
                } else {
                    SessionService.show(this, message.title, message.endsAt);
                    askForNotices();
                }
                settle();
            }
            case ALERT -> Notices.alert(this, message.title, message.body);
            case CLOSE_ALERT -> Notices.closeAlert(this);
            case SAVE -> save(message);
            case AUDIBLE -> {
                sound.rules.audible(message.audible);
                settle();
            }
            case SOUND_WANTED -> turnSoundOn();
        }
    }

    private void endSession() {
        SessionService.end();
        if (sound == null) return;
        sound.rules.ended();
        settle();
    }

    @Override
    public void onOpening() {
        if (sound == null) return;
        sound.rules.audible(false);
        sound.settle();
        if (SessionService.hasSession()) {
            later.removeCallbacks(noSessionCameBack);
            later.postDelayed(noSessionCameBack, SESSION_ANSWER_MS);
        }
    }

    @Override
    public void onLoaded() {
        if (sound != null && sound.isHeld()) hold(true);
    }

    @Override
    public void onCrashed() {
        if (house == null) return;
        onFullScreenLeft();
        root.removeView(house);
        house.destroy();
        house = null;
        if (SystemClock.elapsedRealtime() - loadedAt < CRASH_LOOP_MS) {
            endSession();
            tell(R.string.page_failed);
        } else if (seen || SessionService.hasSession()) {
            openHouse();
        }
    }

    private void askForNotices() {
        if (Build.VERSION.SDK_INT < 33 || askedForNotices || !seen) return;
        askedForNotices = true;
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, ALLOW_NOTICES);
        }
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        if (request == ALLOW_NOTICES) SessionService.refreshNotice();
    }

    // Links and files

    @Override
    public void onLink(Site.Link link, Uri uri) {
        String action = link == Site.Link.CALL ? Intent.ACTION_DIAL : Intent.ACTION_VIEW;
        try {
            startActivity(new Intent(action, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException none) {
            say(this, R.string.no_app);
        }
    }

    private void save(Message file) {
        unsaved = file.content;
        Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(file.mime)
                .putExtra(Intent.EXTRA_TITLE, file.name);
        try {
            startActivityForResult(create, SAVE_FILE);
        } catch (ActivityNotFoundException none) {
            unsaved = null;
            say(this, R.string.not_saved);
        }
    }

    /** Any kind of file, because phones often do not know what a .json is. The page checks it. */
    @Override
    public void onChooseFile(ValueCallback<Uri[]> chosen) {
        if (chosenFile != null) chosenFile.onReceiveValue(null);
        chosenFile = chosen;
        Intent open = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*");
        try {
            startActivityForResult(open, OPEN_FILE);
        } catch (ActivityNotFoundException none) {
            onActivityResult(OPEN_FILE, RESULT_CANCELED, null);
            say(this, R.string.no_app);
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == OPEN_FILE && chosenFile != null) {
            chosenFile.onReceiveValue(uri == null ? null : new Uri[] {uri});
            chosenFile = null;
        } else if (request == SAVE_FILE) {
            String content = unsaved;
            unsaved = null;
            if (uri == null) return;
            Context app = getApplicationContext();
            new Thread(() -> {
                boolean written = write(app.getContentResolver(), uri, content);
                later.post(() -> say(app, written ? R.string.saved : R.string.not_saved));
            }).start();
        }
    }

    /** `content` is null when Android closed the app while the user chose a place. */
    private static boolean write(ContentResolver files, Uri uri, String content) {
        if (content != null) {
            try (OutputStream out = files.openOutputStream(uri, "wt")) {
                out.write(content.getBytes(StandardCharsets.UTF_8));
                return true;
            } catch (IOException | RuntimeException failed) {
                // Below: half a backup is worse than none.
            }
        }
        try {
            DocumentsContract.deleteDocument(files, uri);
        } catch (IOException | RuntimeException failed) {
            // An empty file stays behind. The user is told that nothing was saved.
        }
        return false;
    }

    private static void say(Context context, int message) {
        Toast.makeText(context, message, Toast.LENGTH_LONG).show();
    }

    // Back

    private void listenForBack() {
        if (Build.VERSION.SDK_INT < 33) return;
        getOnBackInvokedDispatcher()
                .registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
    }

    /** Only called before Android 13. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        back();
    }

    /** Closes a panel, then the full screen, then leaves the app without ending it. */
    private void back() {
        if (house == null) {
            finish();
            return;
        }
        Runnable leave = () -> {
            if (leaveFullScreen != null) leaveFullScreen.onCustomViewHidden();
            else moveTaskToBack(true);
        };
        // A page that hangs must not hold the user.
        later.postDelayed(leave, BACK_ANSWER_MS);
        house.back(closed -> {
            if (!later.hasCallbacks(leave)) return;
            later.removeCallbacks(leave);
            if (!closed) leave.run();
        });
    }

    // Screen

    @SuppressWarnings("deprecation")
    private void fillWindow() {
        WindowManager.LayoutParams window = getWindow().getAttributes();
        if (Build.VERSION.SDK_INT >= 30) {
            window.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            getWindow().setDecorFitsSystemWindows(false);
        } else {
            window.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        getWindow().setAttributes(window);
        showBars(true);
        root.setOnApplyWindowInsetsListener((view, insets) -> makeRoom(insets));
    }

    /** What this WebView would not tell the page is kept free around it. */
    @SuppressWarnings("deprecation")
    private WindowInsets makeRoom(WindowInsets insets) {
        if (Build.VERSION.SDK_INT < 30) {
            DisplayCutout notch = insets.getDisplayCutout();
            root.setPadding(
                    Math.max(insets.getSystemWindowInsetLeft(), notch == null ? 0 : notch.getSafeInsetLeft()),
                    Math.max(insets.getSystemWindowInsetTop(), notch == null ? 0 : notch.getSafeInsetTop()),
                    Math.max(insets.getSystemWindowInsetRight(), notch == null ? 0 : notch.getSafeInsetRight()),
                    Math.max(insets.getSystemWindowInsetBottom(), notch == null ? 0 : notch.getSafeInsetBottom()));
            return insets.consumeSystemWindowInsets().consumeDisplayCutout();
        }
        int bars = WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout();
        int own = (webViewVersion < WEBVIEW_KNOWS_BARS ? bars : 0)
                | (webViewVersion < WEBVIEW_KNOWS_KEYBOARD ? WindowInsets.Type.ime() : 0);
        if (own == 0) return insets;
        Insets room = insets.getInsets(own);
        root.setPadding(room.left, room.top, room.right, room.bottom);
        WindowInsets.Builder rest = new WindowInsets.Builder(insets).setInsets(own, Insets.NONE);
        if ((own & bars) != 0) rest.setDisplayCutout(null);
        return rest.build();
    }

    @SuppressWarnings("deprecation")
    private void showBars(boolean show) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = root.getWindowInsetsController();
            if (bars == null) return;
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (show) bars.show(WindowInsets.Type.systemBars());
            else bars.hide(WindowInsets.Type.systemBars());
            return;
        }
        int behindBars = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN;
        int hidden = View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
        root.setSystemUiVisibility(show ? behindBars : behindBars | hidden);
    }

    @Override
    public void onFullScreen(View view, WebChromeClient.CustomViewCallback leave) {
        if (fullScreen != null) {
            leave.onCustomViewHidden();
            return;
        }
        fullScreen = view;
        leaveFullScreen = leave;
        root.addView(view, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        showBars(false);
    }

    @Override
    public void onFullScreenLeft() {
        if (fullScreen == null) return;
        root.removeView(fullScreen);
        fullScreen = null;
        leaveFullScreen = null;
        showBars(true);
    }
}
