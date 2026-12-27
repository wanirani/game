package kr.pungun.footkick;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * 웹 화면이 청하는 파일을 APK 안의 assets/www 에서 꺼내 준다. 게임 파일이 아닌 것은 모두 거절한다: 바깥으로 나가는 길은 없다.
 * ORIGIN 은 영원히 바꾸지 않는다. 웹 화면의 저장(localStorage)이 이 주소에 매달려 있다.
 */
final class GameFiles {
    static final String HOST = "appassets.androidplatform.net";
    static final String ORIGIN = "https://" + HOST;
    private static final String ROOT = "www";
    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        String[] t = {
            "html", "text/html", "js", "text/javascript", "mjs", "text/javascript", "css", "text/css", "json", "application/json", "txt", "text/plain", "svg", "image/svg+xml",
            "webp", "image/webp", "png", "image/png", "jpg", "image/jpeg", "mp3", "audio/mpeg", "ogg", "audio/ogg", "wav", "audio/wav", "m4a", "audio/mp4",
            "mp4", "video/mp4", "webm", "video/webm", "woff2", "font/woff2", "glb", "model/gltf-binary", "bin", "application/octet-stream", "ktx2", "image/ktx2", "wasm", "application/wasm",
        };
        for (int i = 0; i < t.length; i += 2) TYPES.put(t[i], t[i + 1]);
    }

    private final AssetManager assets;

    GameFiles(AssetManager assets) { this.assets = assets; }

    static boolean ours(Uri u) {
        return u != null && "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && (u.getPort() == -1 || u.getPort() == 443) && u.getUserInfo() == null;
    }

    /** null = 웹 화면이 스스로 아는 주소(blob · data) */
    WebResourceResponse open(WebResourceRequest rq) {
        Uri u = rq.getUrl();
        String scheme = u.getScheme();
        if ("blob".equals(scheme) || "data".equals(scheme)) return null;
        if (!ours(u)) return none(403, "Forbidden");
        if (!"GET".equals(rq.getMethod()) && !"HEAD".equals(rq.getMethod())) return none(405, "Method Not Allowed");
        String path = clean(u.getPath());
        if (path == null) return none(404, "Not Found");
        try {
            InputStream in = assets.open(ROOT + path, AssetManager.ACCESS_RANDOM);
            long size = in.available();                                   // assets 의 흐름은 남은 길이를 그대로 말한다 (눌러 담은 파일도)
            Map<String, String> h = headers();
            h.put("Accept-Ranges", "bytes");
            String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
            if (type == null) type = "application/octet-stream";
            boolean text = type.startsWith("text/") || type.endsWith("json") || type.endsWith("+xml");
            long[] r = range(rq.getRequestHeaders(), size);
            if (r == null) return new WebResourceResponse(type, text ? "utf-8" : null, 200, "OK", h, in);
            if (r.length == 0) { in.close(); h.put("Content-Range", "bytes */" + size); return new WebResourceResponse(type, null, 416, "Range Not Satisfiable", h, empty()); }
            // 부분 청하기: 앞은 자르지 않는다. 웹 화면이 Range 를 스스로 읽고 그 자리까지 건너뛴다 (여기서 자르면 두 번 잘린다). 끝은 스스로 멈추지 않으므로(웹뷰 113) 여기서 끊는다
            h.put("Content-Range", "bytes " + r[0] + "-" + r[1] + "/" + size);
            return new WebResourceResponse(type, text ? "utf-8" : null, 206, "Partial Content", h, r[1] < size - 1 ? new Upto(in, r[1] + 1) : in);
        } catch (IOException e) {
            return none(404, "Not Found");
        }
    }

    /** '/' 로 시작하는 깨끗한 길. 위로 올라가거나 빈 토막이 있으면 null */
    static String clean(String path) {
        if (path == null || path.isEmpty() || "/".equals(path)) return "/index.html";
        if (path.charAt(0) != '/' || path.endsWith("/") || path.indexOf('\\') >= 0 || path.indexOf('\0') >= 0) return null;
        for (String s : path.substring(1).split("/", -1)) if (s.isEmpty() || s.equals(".") || s.equals("..")) return null;
        return path;
    }

    /** Range 머리말 → null 없음(또는 우리가 모르는 모양: 통째로) · 빈 배열 벗어남 · [처음, 끝] */
    static long[] range(Map<String, String> head, long size) {
        String v = null;
        if (head != null) for (Map.Entry<String, String> e : head.entrySet()) if ("range".equalsIgnoreCase(e.getKey())) v = e.getValue();
        if (v == null || !v.startsWith("bytes=") || v.indexOf(',') >= 0) return null;
        int d = v.indexOf('-');
        if (d < 0) return null;
        try {
            String a = v.substring(6, d).trim(), b = v.substring(d + 1).trim();
            long from = a.isEmpty() ? Math.max(0, size - Long.parseLong(b)) : Long.parseLong(a);
            long to = a.isEmpty() || b.isEmpty() ? size - 1 : Math.min(size - 1, Long.parseLong(b));
            return from >= size || from > to ? new long[0] : new long[] { from, to };
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /** 처음부터 left 바이트에서 끝나는 흐름 */
    static final class Upto extends FilterInputStream {
        private long left;
        Upto(InputStream in, long left) { super(in); this.left = left; }
        @Override public int read() throws IOException {
            int b = left > 0 ? in.read() : -1;
            if (b >= 0) left--;
            return b;
        }
        @Override public int read(byte[] b, int at, int n) throws IOException {
            if (n == 0) return 0;
            int got = left > 0 ? in.read(b, at, (int) Math.min(n, left)) : -1;
            if (got > 0) left -= got;
            return got;
        }
        @Override public long skip(long n) throws IOException { long got = in.skip(Math.max(0, Math.min(n, left))); left -= got; return got; }
        @Override public int available() throws IOException { return (int) Math.min(left, in.available()); }
        @Override public boolean markSupported() { return false; }
    }

    private static Map<String, String> headers() {
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-cache");                              // 오래 쌓아 두지 않는다: 새 버전을 깔면 새 파일이 나와야 한다
        h.put("X-Content-Type-Options", "nosniff");
        return h;
    }

    private static InputStream empty() { return new ByteArrayInputStream(new byte[0]); }

    private static WebResourceResponse none(int code, String why) { return new WebResourceResponse("text/plain", "utf-8", code, why, headers(), empty()); }
}
