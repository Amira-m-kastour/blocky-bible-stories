package com.kastour.blockybible;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

/** Blocky Bible Stories for Android TV: shows the website full screen, driven by the TV remote. */
public class MainActivity extends Activity {
    private static final String HOST = "amira-m-kastour.github.io";
    private static final String HOME = "https://" + HOST + "/blocky-bible-stories/?tv=1";
    private static final String OFFLINE =
        "<html><body style='margin:0;height:100vh;display:flex;align-items:center;justify-content:center;"
      + "background:#1f2a3a;color:#fff;font-family:sans-serif;text-align:center'><div>"
      + "<h1>No internet connection</h1><p>Connect the TV to the internet, then press OK to try again.</p>"
      + "<h1 dir='rtl'>لا يوجد اتصال بالإنترنت</h1><p dir='rtl'>صِل التلفاز بالإنترنت، ثم اضغط موافق للمحاولة مرة أخرى.</p>"
      + "</div></body></html>";

    private WebView web;
    private boolean offline;
    private long lastBack;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUserAgentString(s.getUserAgentString() + " BlockyBibleTV/1");

        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOST.equals(request.getUrl().getHost()); // stay inside the site
            }
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showOffline();
            }
        });

        if (state != null) web.restoreState(state); else web.loadUrl(HOME);
        web.requestFocus();
    }

    private void showOffline() {
        offline = true;
        web.loadDataWithBaseURL(null, OFFLINE, "text/html", "utf-8", null);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (offline && (k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_ENTER)) {
            if (e.getAction() == KeyEvent.ACTION_UP) { offline = false; web.loadUrl(HOME); }
            return true;
        }
        String key = null;
        switch (k) {
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: case KeyEvent.KEYCODE_HEADSETHOOK: key = "MediaPlayPause"; break;
            case KeyEvent.KEYCODE_MEDIA_PLAY: key = "MediaPlay"; break;
            case KeyEvent.KEYCODE_MEDIA_PAUSE: case KeyEvent.KEYCODE_MEDIA_STOP: key = "MediaPause"; break;
            case KeyEvent.KEYCODE_MEDIA_NEXT: case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: key = "MediaTrackNext"; break;
            case KeyEvent.KEYCODE_MEDIA_PREVIOUS: case KeyEvent.KEYCODE_MEDIA_REWIND: key = "MediaTrackPrevious"; break;
        }
        if (key != null) {
            if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0)
                web.evaluateJavascript("dispatchEvent(new KeyboardEvent('keydown',{key:'" + key + "'}))", null);
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (offline) { finish(); return; }
        // Let the site close an open story first; otherwise press Back twice to leave.
        web.evaluateJavascript("window.tvBack ? String(window.tvBack()) : 'false'", result -> {
            if ("\"true\"".equals(result)) return;
            long now = System.currentTimeMillis();
            if (now - lastBack < 2500) finish();
            else { lastBack = now; Toast.makeText(this, R.string.exit_hint, Toast.LENGTH_SHORT).show(); }
        });
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
