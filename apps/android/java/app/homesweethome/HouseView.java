package app.homesweethome;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.graphics.Bitmap;
import android.net.Uri;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Map;

/** The WebView. It shows the files of the public build and can load nothing else. */
@SuppressLint("ViewConstructor")
final class HouseView extends WebView {
    interface Owner {
        /** On the main thread, in the order in which the page sent them. */
        void onMessage(Message message);

        /** A new page: it knows nothing yet of what the last one said. */
        void onOpening();

        void onLoaded();

        void onLink(Site.Link link, Uri uri);

        void onChooseFile(ValueCallback<Uri[]> chosen);

        void onFullScreen(View view, WebChromeClient.CustomViewCallback leave);

        void onFullScreenLeft();

        void onCrashed();
    }

    private final Owner owner;
    private final Map<String, String> headers;

    @SuppressLint("SetJavaScriptEnabled")
    HouseView(Context context, Owner owner) {
        super(context);
        this.owner = owner;
        headers = Site.headers(text("web/_headers"));

        boolean debug = (context.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        setWebContentsDebuggingEnabled(debug);
        WebSettings settings = getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        // Sound comes back by itself after a call. The page still waits for the first press.
        settings.setMediaPlaybackRequiresUserGesture(false);
        // The page has fixed places for its letters, as in a browser.
        settings.setTextZoom(100);
        setRendererPriorityPolicy(RENDERER_PRIORITY_IMPORTANT, false);
        setBackgroundColor(context.getColor(R.color.night));
        setOverScrollMode(OVER_SCROLL_NEVER);

        addJavascriptInterface(new Bridge(), "sweetHome");
        setWebViewClient(new Client());
        setWebChromeClient(new Chrome());
        loadUrl(Site.HOME);
    }

    void hold(boolean hold) {
        evaluateJavascript("window.sweetHomeApp?.hold(" + hold + ")", null);
    }

    /** Whether the page had a panel to close. */
    void back(ValueCallback<Boolean> closed) {
        evaluateJavascript(
                "window.sweetHomeApp?.back() ?? false", answer -> closed.onReceiveValue("true".equals(answer)));
    }

    private final class Bridge {
        /** Comes on a thread of the WebView. */
        @JavascriptInterface
        public void post(String json) {
            Message message = Message.read(json);
            if (message != null) HouseView.this.post(() -> owner.onMessage(message));
        }
    }

    private final class Client extends WebViewClient {
        /** Answers every request, so that nothing ever goes on to a network. */
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Site.Page page = Site.find(request.getMethod(), request.getUrl().toString());
            if (page == null) return refusal();
            try {
                InputStream file = page.asset.equals("web/index.html")
                        ? new ByteArrayInputStream(
                                Site.withScript(text(page.asset)).getBytes(StandardCharsets.UTF_8))
                        : getContext().getAssets().open(page.asset);
                return new WebResourceResponse(
                        page.type, page.isText() ? "utf-8" : null, 200, "OK", headers, file);
            } catch (IOException missing) {
                return refusal();
            }
        }

        private WebResourceResponse refusal() {
            return new WebResourceResponse(
                    "text/plain",
                    "utf-8",
                    404,
                    "Not Found",
                    Collections.emptyMap(),
                    new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Site.Link link = Site.link(request.getUrl().toString());
            if (link != Site.Link.NONE && request.hasGesture()) owner.onLink(link, request.getUrl());
            return !Site.HOME.equals(request.getUrl().toString());
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap icon) {
            owner.onOpening();
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            owner.onLoaded();
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            owner.onCrashed();
            return true;
        }
    }

    private final class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(
                WebView view, ValueCallback<Uri[]> chosen, FileChooserParams params) {
            owner.onChooseFile(chosen);
            return true;
        }

        @Override
        public void onShowCustomView(View view, CustomViewCallback leave) {
            owner.onFullScreen(view, leave);
        }

        @Override
        public void onHideCustomView() {
            owner.onFullScreenLeft();
        }
    }

    /** Both files that are read here come with the app. Without them nothing can work. */
    private String text(String asset) {
        try (InputStream file = getContext().getAssets().open(asset)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] part = new byte[8192];
            for (int read = file.read(part); read >= 0; read = file.read(part)) out.write(part, 0, read);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (IOException missing) {
            throw new IllegalStateException(missing);
        }
    }
}
