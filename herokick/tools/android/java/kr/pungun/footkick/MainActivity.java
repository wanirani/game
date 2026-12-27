package kr.pungun.footkick;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Log;
import android.view.Display;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONObject;

/**
 * 앱의 하나뿐인 화면: 게임을 띄운 웹 화면 하나와, 그것을 게임답게 감싸는 일 (docs/ANDROID.md).
 *   화면   꽉 찬 가로, 구멍 난 곳까지, 노는 동안 꺼지지 않는다. 접기 · 돌리기 · 나눈 화면에 새로 만들지 않는다
 *   파일   GameFiles 가 APK 안에서 준다. 저장의 사본은 SaveShelf 가 맡는다
 *   뒤로   게임(HK_HOST.back)이 먼저 받는다. 받지 않으면 두 번 눌러 끝낸다
 *   사고   그리는 프로세스가 죽으면 다시 연다. 웹 화면이 없거나 낡았으면 말로 알린다
 */
public final class MainActivity extends Activity {
    private static final String TAG = "pungun";
    private static final int DARK = 0xFF0B0D12, PICK = 1, PLACE = 2;
    private static final int OLD = 105;                                   // 이보다 낡은 웹 화면이면 먼저 알린다 (게임의 CSS 가 이때부터 다 그려진다)
    private static final long AWAKE_MS = 10 * 60000, SPLASH_MS = 15000, BACK_MS = 1500, TWICE_MS = 3500, CRASH_MS = 60000;

    private final Handler main = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private WebView web;
    private View splash;
    private GameFiles files;
    private static SaveShelf shelf;                                       // 프로세스에 하나: 끄자마자 다시 켜서 화면이 잠깐 둘이어도 자물쇠와 번호는 같다
    private ValueCallback<Uri[]> picking;
    private int placeId;
    private String placeText;
    private boolean resumed, awake;
    private boolean gone;                                                 // 뒤에 있는 사이에 웹 화면이 죽었다: 돌아오면 다시 연다
    private boolean shut;                                                 // 웹뷰가 없거나 낡아서 멈춰 있다: 업데이트하고 돌아오면 다시 살핀다
    private int late;                                                     // 다시 연 뒤에 할 말 (없으면 0)
    private long backAt = -TWICE_MS, crashAt = -CRASH_MS;
    private int crashes;
    private int keyboard;                                                 // 글쇠판의 높이 (안드로이드 11 부터 안다)
    private TextView note;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(null);                                             // 웹 화면의 옛 상태는 되살리지 않는다: 게임은 저장에서 이어진다
        files = new GameFiles(getAssets());
        if (shelf == null) shelf = new SaveShelf(new File(getFilesDir(), "save"));
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = w.getAttributes();
            p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(p);
        }
        if (Build.VERSION.SDK_INT >= 30) w.setDecorFitsSystemWindows(false);
        root = new FrameLayout(this);
        root.setBackgroundColor(DARK);
        setContentView(root, new ViewGroup.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 30) root.setOnApplyWindowInsetsListener((v, in) -> {
            int h = in.isVisible(WindowInsets.Type.ime()) ? in.getInsets(WindowInsets.Type.ime()).bottom : 0;
            if (h != keyboard) { keyboard = h; lift(); }
            return v.onApplyWindowInsets(new WindowInsets.Builder(in).setInsets(WindowInsets.Type.ime(), Insets.NONE).build());      // 글쇠판은 우리가 맡는다: 게임의 크기는 그대로다
        });
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        immerse();
        smooth();
        wake();
        start();
    }

    // ── 웹 화면 ──

    /** 웹뷰를 살피고 연다. 없거나 낡았으면 말로 알린다 */
    private void start() {
        PackageInfo made = null;
        try { made = WebView.getCurrentWebViewPackage(); } catch (RuntimeException e) { Log.w(TAG, "webview: " + e); }
        int major = 0;
        if (made != null && made.versionName != null) try { major = Integer.parseInt(made.versionName.split("\\.")[0]); } catch (NumberFormatException e) { /* 모르는 이름이면 그냥 연다 */ }
        Log.i(TAG, "webview " + (made == null ? "none" : made.packageName + " " + made.versionName));
        shut = made == null || (major > 0 && major < OLD);
        if (made == null) stop(R.string.stop_none, R.string.go_store, this::store, R.string.go_again, this::start);
        else if (shut) stop(R.string.stop_old, R.string.go_store, this::store, R.string.go_anyway, this::open);
        else open();
    }

    @SuppressWarnings("SetJavaScriptEnabled")
    private void open() {
        shut = false;
        root.removeAllViews();
        try {
            web = new WebView(this);
        } catch (RuntimeException e) {                                    // 부품이 갱신되는 중이거나 없다
            Log.w(TAG, "webview: " + e);
            web = null;
            shut = true;
            stop(R.string.stop_none, R.string.go_store, this::store, R.string.go_again, this::start);
            return;
        }
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);                                               // 글자 크기는 게임이 정한다: 시스템의 글자 크기를 곱했다가 게임이 도로 나누던 일(core/textzoom.js)이 없어질 뿐, 보이는 크기는 웹과 같다
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);                                    // 고른 저장 파일(content://)을 읽는다
        s.setGeolocationEnabled(false);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        web.setBackgroundColor(DARK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setDefaultFocusHighlightEnabled(false);
        web.setFocusableInTouchMode(true);
        if (Build.VERSION.SDK_INT >= 29) web.setForceDarkAllowed(false);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.addJavascriptInterface(new Host(this, shelf), "HKNative");
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        splash = new View(this);
        splash.setBackgroundResource(R.drawable.start);
        root.addView(splash, new FrameLayout.LayoutParams(-1, -1));
        final View mine = splash;
        main.postDelayed(() -> { if (splash == mine) shown(); }, SPLASH_MS);
        web.requestFocus();
        if (!resumed) web.onPause();
        web.loadUrl(GameFiles.ORIGIN + "/");
    }

    /** 게임의 첫 그림이 나왔다: 같은 자리의 제목 그림을 걷는다 */
    void shown() {
        final View v = splash;
        if (v == null) return;
        splash = null;
        getWindow().setBackgroundDrawable(new ColorDrawable(DARK));
        v.animate().alpha(0).setDuration(200).withEndAction(() -> root.removeView(v)).start();
    }

    private final class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest rq) { return files.open(rq); }

        /** 우리 주소의 첫 화면 말고는 어디로도 옮겨 가지 않는다 */
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest rq) {
            return !(GameFiles.ours(rq.getUrl()) && "/index.html".equals(GameFiles.clean(rq.getUrl().getPath())));
        }

        /** 웹 화면이 쓰지 않은 글쇠: 패드의 B 를 시스템이 '뒤로' 로 바꾸지 않게 여기서 끝낸다 */
        @Override public void onUnhandledKeyEvent(WebView v, KeyEvent e) { }

        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            Log.w(TAG, "renderer gone, crashed=" + d.didCrash());
            drop(v);
            long now = SystemClock.elapsedRealtime();
            crashes = now - crashAt < CRASH_MS ? crashes + 1 : 1;
            crashAt = now;
            if (crashes >= 3) { crashes = 0; stop(R.string.stop_crash, R.string.go_again, MainActivity.this::open, 0, null); return true; }
            if (resumed) reopen(); else gone = true;                      // 뒤에 있으면 돌아왔을 때 연다 (onResume)
            return true;
        }
    }

    private void reopen() {
        gone = false;
        open();
        if (web != null) say(late != 0 ? late : R.string.came_back);
        late = 0;
    }

    /** 돌아온 답이 갈 곳을 잃었다. 아직 다시 열지 않았으면(답은 onResume 보다 먼저 온다) 연 뒤에 말한다 */
    private void tell(int text) { if (gone) late = text; else if (web != null) say(text); }

    /** 웹 화면을 버린다. 대답을 기다리던 파일 고르기는 '고르지 않음' 으로 닫는다 */
    private void drop(WebView v) {
        if (v == null || v != web) return;
        web = null;
        splash = null;
        placeText = null;
        answer(null);
        root.removeAllViews();
        v.destroy();
    }

    private final class Chrome extends WebChromeClient {
        /** 불러오기의 '파일 고르기'. 어느 앱의 파일이든, 이름만 보고 막지 않는다 */
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            answer(null);
            picking = cb;
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException | SecurityException e) { answer(null); say(R.string.no_picker); }
            return true;                                                  // 답은 늘 한 번 준다
        }
        @Override public void onPermissionRequest(PermissionRequest r) { r.deny(); }
        @Override public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }      // 기본 그림(회색 단추)이 번쩍이지 않게
        @Override public boolean onConsoleMessage(ConsoleMessage m) {
            if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR || m.messageLevel() == ConsoleMessage.MessageLevel.WARNING) Log.w(TAG, m.message() + " @" + m.sourceId() + ":" + m.lineNumber());
            return true;
        }
    }

    private void answer(Uri[] got) {
        ValueCallback<Uri[]> cb = picking;
        picking = null;
        if (cb != null) cb.onReceiveValue(got);
    }

    // ── 저장 파일 ──

    /** 다운로드 폴더에 넣고 실제 이름을 돌려준다. 안드로이드 9 까지는 권한 없이 넣을 길이 없어 시스템의 저장 창을 띄운다 */
    void saveFile(int id, String name, String text) {
        String file = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_");
        if (Build.VERSION.SDK_INT >= 29) {
            new Thread(() -> {
                String got = null;
                try { got = toDownloads(file, text); } catch (IOException | RuntimeException e) { Log.w(TAG, "save file: " + e); }
                final String real = got;
                main.post(() -> done(id, real, real == null ? null : getString(R.string.saved_download), "unavailable"));
            }).start();
            return;
        }
        if (placeText != null) done(placeId, null, null, "declined");
        placeId = id;
        placeText = text;
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/plain").putExtra(Intent.EXTRA_TITLE, file);
        try { startActivityForResult(i, PLACE); } catch (ActivityNotFoundException | SecurityException e) { placeText = null; done(id, null, null, "unavailable"); }
    }

    private String toDownloads(String name, String text) throws IOException {
        if (Build.VERSION.SDK_INT < 29) throw new IOException("old");
        ContentResolver r = getContentResolver();
        Uri u = null;
        for (int k = 0; u == null && k < 2; k++) {
            String as = k == 0 ? name : name.replaceAll("(\\.txt)?$", new SimpleDateFormat("_HHmmss", Locale.US).format(new Date()) + ".txt");      // 같은 이름이 서른 개를 넘으면 시스템이 더 만들지 않는다
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, as);
            v.put(MediaStore.MediaColumns.MIME_TYPE, "text/plain");
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            try { u = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v); } catch (IllegalStateException | IllegalArgumentException e) { if (k > 0) throw e; }
        }
        if (u == null) throw new IOException("no place");
        try {
            put(u, text);
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.IS_PENDING, 0);
            r.update(u, v, null, null);
        } catch (IOException | RuntimeException e) {
            r.delete(u, null, null);
            throw e;
        }
        return nameOf(u, name);
    }

    private void put(Uri u, String text) throws IOException {
        try (OutputStream out = getContentResolver().openOutputStream(u, "w")) {
            if (out == null) throw new IOException("no stream");
            out.write(text.getBytes(StandardCharsets.UTF_8));
        }
    }

    private String nameOf(Uri u, String or) {
        try (Cursor c = getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (RuntimeException e) { /* 이름을 말해 주지 않는 곳 */ }
        return or;
    }

    /** 게임에게 답한다: 이름과 곳, 아니면 까닭 */
    private void done(int id, String name, String where, String why) {
        if (web != null) web.evaluateJavascript("HK_HOST.done(" + id + "," + (name == null ? "null" : JSONObject.quote(name)) + "," + (where == null ? "null" : JSONObject.quote(where)) + "," + JSONObject.quote(why) + ")", null);
    }

    @Override protected void onActivityResult(int what, int code, Intent data) {
        super.onActivityResult(what, code, data);
        Uri u = code == RESULT_OK && data != null ? data.getData() : null;
        if (u != null && !"content".equals(u.getScheme())) u = null;      // 앱 안의 파일을 가리키는 주소는 받지 않는다
        if (what == PICK) {
            if (picking == null) { if (u != null) tell(R.string.pick_again); return; }      // 고르는 사이에 앱이 새로 떴다
            answer(u == null ? null : new Uri[] { u });
        } else if (what == PLACE) {
            String text = placeText;
            placeText = null;
            if (text == null) { if (u != null) { forget(u); tell(R.string.save_again); } return; }
            if (u == null) { done(placeId, null, null, "declined"); return; }
            try { put(u, text); done(placeId, nameOf(u, ""), getString(R.string.saved_picked), ""); } catch (IOException | RuntimeException e) { Log.w(TAG, "save file: " + e); forget(u); done(placeId, null, null, "unavailable"); }
        }
    }

    private void forget(Uri u) { try { DocumentsContract.deleteDocument(getContentResolver(), u); } catch (IOException | RuntimeException e) { /* 지우지 못하는 곳 */ } }

    // ── 뒤로 ──

    /** 게임이 맡으면 그만. 맡지 않거나(타이틀 · 불러오는 중) 대답이 없으면, 알리는 말이 떠 있는 동안 한 번 더 눌러야 끝난다. 말이 뜨기 전에 누른 것은 세지 않는다: 멈칫한 사이에 급히 두 번 눌러도 경기에서 쫓겨나지 않는다 */
    private void back() {
        if (web == null) { quit(); return; }
        final long at = SystemClock.elapsedRealtime();
        final boolean[] over = { false };
        final Runnable no = () -> { if (!over[0]) { over[0] = true; twice(at); } };
        web.evaluateJavascript("!!(window.HK_HOST&&HK_HOST.back&&HK_HOST.back())", v -> { if ("true".equals(v)) over[0] = true; else no.run(); });
        main.postDelayed(no, BACK_MS);
    }

    private void twice(long at) {
        if (at > backAt && at - backAt < TWICE_MS) { quit(); return; }
        backAt = SystemClock.elapsedRealtime();
        say(R.string.back_again);
    }

    @SuppressWarnings("deprecation") @Override public void onBackPressed() { back(); }      // 안드로이드 12 까지

    void quit() {
        finishAndRemoveTask();
    }

    // ── 화면과 글쇠 ──

    @SuppressWarnings("deprecation")
    private void immerse() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getDecorView().getWindowInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
            return;
        }
        w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    /** 화면을 120 Hz 로 청한다(있으면. 없으면 가장 빠른 것): 게임이 60 · 40 · 30 가운데 고른 박자로 그린다 (src/core/loop.js). 60 Hz 화면은 그대로다 */
    @SuppressWarnings("deprecation")
    private void smooth() {
        Display d = Build.VERSION.SDK_INT >= 30 ? getDisplay() : getWindowManager().getDefaultDisplay();
        if (d == null) return;
        Display.Mode now = d.getMode();
        float best = now.getRefreshRate();
        for (Display.Mode m : d.getSupportedModes()) {
            if (m.getPhysicalWidth() != now.getPhysicalWidth() || m.getPhysicalHeight() != now.getPhysicalHeight()) continue;
            float hz = m.getRefreshRate();
            if (Math.abs(hz - 120) < 1 ? Math.abs(best - 120) >= 1 : Math.abs(best - 120) >= 1 && hz > best) best = hz;
        }
        WindowManager.LayoutParams p = getWindow().getAttributes();
        if (p.preferredRefreshRate != best) { p.preferredRefreshRate = best; getWindow().setAttributes(p); }
    }

    /** 만지는 동안과 그 뒤 10분은 화면이 꺼지지 않는다 */
    private void wake() {
        main.removeCallbacks(sleep);
        main.postDelayed(sleep, AWAKE_MS);
        if (awake) return;
        awake = true;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
    private final Runnable sleep = () -> { awake = false; getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); };
    private long wokeAt;

    @Override public void onUserInteraction() {
        long now = SystemClock.elapsedRealtime();
        if (awake && now - wokeAt < 5000) return;
        wokeAt = now;
        wake();
    }

    /** 패드의 단추와 Esc 는 웹 화면이 모두 쓴 것으로 친다: 남겨 두면 시스템이 B 와 Esc 를 '뒤로' 로 바꾼다 */
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (k == KeyEvent.KEYCODE_BACK && (e.getFlags() & KeyEvent.FLAG_FALLBACK) != 0) return true;
        boolean ours = super.dispatchKeyEvent(e);
        return ours || (web != null && (KeyEvent.isGamepadButton(k) || k == KeyEvent.KEYCODE_ESCAPE));
    }

    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) { onUserInteraction(); return super.dispatchGenericMotionEvent(e); }

    /** 글쇠판이 글 쓰는 칸을 가리면 그만큼 화면을 올린다. 게임의 크기와 짜임은 바뀌지 않는다 */
    void lift() {
        if (web == null || Build.VERSION.SDK_INT < 30) return;
        if (keyboard <= 0) { web.animate().translationY(0).setDuration(150).start(); return; }
        final int high = keyboard;
        web.evaluateJavascript("(function(){var e=document.activeElement,r=e&&/^(INPUT|TEXTAREA)$/.test(e.tagName)&&e.getBoundingClientRect();return r?r.bottom/innerHeight+' '+r.top/innerHeight:''})()", v -> {
            if (web == null || high != keyboard || v == null || v.length() < 5) return;
            String[] a = v.substring(1, v.length() - 1).split(" ");
            try {
                float h = web.getHeight(), gap = 12 * getResources().getDisplayMetrics().density, bottom = Float.parseFloat(a[0]) * h + gap, top = Float.parseFloat(a[1]) * h - gap;
                float up = Math.max(0, Math.min(bottom - (h - high), Math.max(0, top)));
                web.animate().translationY(-up).setDuration(150).start();
            } catch (NumberFormatException e) { /* 글 쓰는 칸이 없다 */ }
        });
    }

    // ── 오가기 ──

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        immerse();
        smooth();
        if (web != null) { web.onResume(); web.requestFocus(); } else if (gone) reopen(); else if (shut) start();
    }

    /** 가려지면 게임이 멈추고(visibilitychange) 소리가 잔다. 타이머는 세우지 않는다: 저장이 마저 적힌다 */
    @Override protected void onPause() {
        resumed = false;
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override public void onWindowFocusChanged(boolean on) {
        super.onWindowFocusChanged(on);
        if (!on) return;
        immerse();
        if (web != null) web.requestFocus();
    }

    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        immerse();
        smooth();
        if (splash != null) splash.setBackgroundResource(R.drawable.start);
    }

    @Override protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        drop(web);
        super.onDestroy();
    }

    // ── 말 ──

    String version() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return ""; }
    }

    /** 짧은 말을 아래쪽에 잠깐 띄운다. 시스템의 토스트는 늦게 뜨거나 막힐 수 있어 쓰지 않는다: '한 번 더 누르면' 은 꼭 보여야 한다 */
    private void say(int text) {
        float u = getResources().getDisplayMetrics().density;
        if (note == null) {
            note = new TextView(this);
            GradientDrawable back = new GradientDrawable();
            back.setColor(0xF0181B22);
            back.setCornerRadius(6 * u);
            note.setBackground(back);
            note.setTextColor(Color.WHITE);
            note.setTextSize(16);
            note.setGravity(Gravity.CENTER);
            note.setPadding(Math.round(20 * u), Math.round(12 * u), Math.round(20 * u), Math.round(12 * u));
        }
        hush.run();
        note.setText(text);
        FrameLayout.LayoutParams at = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        at.setMargins(Math.round(24 * u), 0, Math.round(24 * u), Math.round(28 * u));
        root.addView(note, at);
        note.announceForAccessibility(note.getText());
        main.postDelayed(hush, TWICE_MS);
    }
    private final Runnable hush = this::hush;
    private void hush() { main.removeCallbacks(hush); root.removeView(note); }

    /** 게임을 열 수 없을 때의 화면: 글과 단추 하나나 둘 */
    private void stop(int text, int a, Runnable onA, int b, Runnable onB) {
        root.removeAllViews();
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        int u = Math.round(16 * getResources().getDisplayMetrics().density);
        box.setPadding(3 * u, u, 3 * u, u);
        for (int k = 0; k < 2; k++) {
            TextView t = new TextView(this);
            t.setText(k == 0 ? R.string.stop_title : text);
            t.setTextColor(k == 0 ? Color.WHITE : 0xFFC9CED8);
            t.setTextSize(k == 0 ? 22 : 16);
            t.setGravity(Gravity.CENTER);
            t.setPadding(0, 0, 0, u);
            box.addView(t);
        }
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER);
        for (int k = 0; k < 2; k++) {
            if ((k == 0 ? a : b) == 0) continue;
            Button t = new Button(this);
            t.setText(k == 0 ? a : b);
            t.setAllCaps(false);
            final Runnable go = k == 0 ? onA : onB;
            t.setOnClickListener(v -> go.run());
            row.addView(t);
        }
        box.addView(row);
        root.addView(box, new FrameLayout.LayoutParams(-1, -1));
        getWindow().setBackgroundDrawable(new ColorDrawable(DARK));
    }

    private void store() {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.webview"))); } catch (ActivityNotFoundException e) { say(R.string.no_store); }
    }
}
