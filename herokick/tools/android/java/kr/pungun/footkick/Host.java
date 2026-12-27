package kr.pungun.footkick;

import android.os.Build;
import android.webkit.JavascriptInterface;
import java.io.IOException;

/** 게임(host.js)이 부르는 것들. 웹 화면의 다른 실에서 불린다: 화면을 만지는 일은 액티비티가 제 실에서 한다. 우리 주소의 화면만 이 물건을 본다 (바깥으로 옮겨 가는 길을 막아 두었다) */
final class Host {
    private static volatile Host live;                                    // 지금의 화면. 끄자마자 다시 켜면 닫히는 화면이 잠깐 함께 산다: 그쪽이 늦게 적어 새 저장을 덮지 못하게 한다
    private final MainActivity app;
    private final SaveShelf shelf;

    Host(MainActivity app, SaveShelf shelf) { this.app = app; this.shelf = shelf; live = this; }

    @JavascriptInterface public String version() { return app.version(); }

    /** 저장의 사본: 목록 · 읽기 · 적기 · 지우기. 적기와 지우기는 새 번호를 준다. 못 적었으면 0 */
    @JavascriptInterface public String saves() { return shelf.index(); }
    @JavascriptInterface public String saveRead(String key) { return shelf.read(key); }
    @JavascriptInterface public double saveWrite(String key, String text, double least) { return put(key, text == null ? "" : text, least); }
    @JavascriptInterface public double saveDrop(String key, double least) { return put(key, null, least); }

    private double put(String key, String text, double least) {
        if (live != this || key == null || !key.matches("herokick\\.[^\\p{Cntrl}]{1,90}")) return 0;
        try { return shelf.write(key, text, (long) least); } catch (IOException | RuntimeException e) { android.util.Log.w("pungun", "save copy: " + e); return 0; }
    }

    /** 저장 파일을 사람의 폴더에. 답은 HK_HOST.done(번호, …) 으로 간다. asks = 어디에 둘지 시스템의 창이 묻는다 (안드로이드 9 까지) */
    @JavascriptInterface public boolean asks() { return Build.VERSION.SDK_INT < 29; }
    @JavascriptInterface public void saveFile(int id, String name, String text) { app.runOnUiThread(() -> app.saveFile(id, name, text)); }

    /** 첫 그림이 나왔다: 제목 그림을 걷는다 */
    @JavascriptInterface public void shown() { app.runOnUiThread(app::shown); }
    /** 글을 쓰는 칸이 바뀌었다: 글쇠판에 가리면 화면을 올린다 */
    @JavascriptInterface public void typing() { app.runOnUiThread(app::lift); }
    @JavascriptInterface public void quit() { app.runOnUiThread(app::quit); }
}
