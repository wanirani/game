package kr.pungun.footkick;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.CRC32;

/**
 * 저장의 사본. 웹 화면의 localStorage 는 몇 초 뒤에야 디스크에 적히므로, 적힌 것을 여기에도 그 자리에서 적는다 (host.js 가 부른다).
 * 열쇠 하나 = 파일 하나(files/save). 첫 줄이 'HKS1 번호 set|gone CRC 길이' 이고 그다음이 글이다. 번호는 적을 때마다 하나씩 커진다: 어느 쪽이 새것인지는 번호가 말한다.
 * 새 파일(.new)을 다 적은 뒤에 이름을 바꾸고, 앞의 것은 .old 로 남긴다. 어느 순간에 죽어도 셋 가운데 온전하고 번호가 가장 큰 것이 저장이다.
 * 안드로이드의 것은 쓰지 않는다: ShelfProof.java 가 이 파일을 그대로 돌려 본다.
 */
final class SaveShelf {
    private static final String[] KINDS = { ".sav", ".new", ".old" };
    private final File dir;
    private final Map<String, long[]> known = new HashMap<>();            // 파일 이름 → [번호, 지운 자리면 1]
    private final ExecutorService later = Executors.newSingleThreadExecutor();
    private boolean read;

    SaveShelf(File dir) { this.dir = dir; }

    private static final class Entry { long seq; boolean gone; String text, kind; }

    /** 있는 것 모두. 한 줄에 하나: '번호 지운자리면1 열쇠' */
    synchronized String index() {
        StringBuilder out = new StringBuilder();
        for (Map.Entry<String, long[]> e : new TreeMap<>(all()).entrySet()) out.append(e.getValue()[0]).append(' ').append(e.getValue()[1]).append(' ').append(keyOf(e.getKey())).append('\n');
        return out.toString();
    }

    synchronized String read(String key) {
        Entry e = best(nameOf(key));
        return e == null || e.gone ? null : e.text;
    }

    /** 그 자리에서 적는다. text 가 null 이면 '지웠다' 고 적는다. least = 웹 화면이 아는 번호 → 새 번호. 못 적으면 예외 */
    synchronized long write(String key, String text, long least) throws IOException {
        String name = nameOf(key);
        long[] was = all().get(name);
        long seq = Math.max(least, was == null ? 0 : was[0]) + 1;
        byte[] body = text == null ? new byte[0] : text.getBytes(StandardCharsets.UTF_8);
        CRC32 crc = new CRC32();
        crc.update(body);
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("no folder");
        final File now = new File(dir, name + ".sav"), old = new File(dir, name + ".old"), fresh = new File(dir, name + ".new");
        try (FileOutputStream out = new FileOutputStream(fresh)) {
            out.write(("HKS1 " + seq + (text == null ? " gone " : " set ") + Long.toHexString(crc.getValue()) + " " + body.length + "\n").getBytes(StandardCharsets.US_ASCII));
            out.write(body);
        } catch (IOException e) {
            fresh.delete();
            throw e;
        }
        if (now.exists() && !now.renameTo(old)) { fresh.delete(); throw new IOException("rename"); }
        if (!fresh.renameTo(now)) { old.renameTo(now); fresh.delete(); throw new IOException("rename"); }
        known.put(name, new long[] { seq, text == null ? 1 : 0 });
        later.execute(() -> sync(now));                                   // 앱이 죽는 것에는 여기까지로 충분하다. 전원이 꺼지는 것까지 막으려면 디스크에 내려야 한다
        return seq;
    }

    private Map<String, long[]> all() {
        if (read) return known;
        String[] names = dir.list();
        if (names != null) for (String f : names) {
            int d = f.lastIndexOf('.');
            String name = d > 0 ? f.substring(0, d) : null;
            if (name == null || known.containsKey(name)) continue;
            Entry e = best(name);
            if (e == null) continue;
            if (e.kind.equals(".new")) { File now = new File(dir, name + ".sav"); now.renameTo(new File(dir, name + ".old")); new File(dir, name + ".new").renameTo(now); }      // 이름을 바꾸기 직전에 죽었다: 마저 한다
            known.put(name, new long[] { e.seq, e.gone ? 1 : 0 });
        }
        read = true;
        return known;
    }

    private Entry best(String name) {
        Entry top = null;
        for (String k : KINDS) {
            Entry e = load(new File(dir, name + k));
            if (e != null && (top == null || e.seq > top.seq)) { top = e; top.kind = k; }
        }
        return top;
    }

    private static Entry load(File f) {
        if (!f.isFile()) return null;
        try (FileInputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream all = new ByteArrayOutputStream((int) f.length() + 16);
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) all.write(buf, 0, n);
            byte[] b = all.toByteArray();
            int nl = 0;
            while (nl < b.length && nl < 120 && b[nl] != '\n') nl++;
            String[] h = new String(b, 0, nl, StandardCharsets.US_ASCII).split(" ");
            if (h.length != 5 || !"HKS1".equals(h[0]) || b.length - nl - 1 != Integer.parseInt(h[4])) return null;
            CRC32 crc = new CRC32();
            crc.update(b, nl + 1, b.length - nl - 1);
            if (crc.getValue() != Long.parseLong(h[3], 16)) return null;
            Entry e = new Entry();
            e.seq = Long.parseLong(h[1]);
            e.gone = "gone".equals(h[2]);
            e.text = e.gone ? null : new String(b, nl + 1, b.length - nl - 1, StandardCharsets.UTF_8);
            return e;
        } catch (IOException | NumberFormatException e) {
            return null;
        }
    }

    private static void sync(File f) {
        try (RandomAccessFile r = new RandomAccessFile(f, "r")) { r.getFD().sync(); } catch (IOException e) { /* 다음 저장이 다시 한다 */ }
    }

    /** 열쇠 → 파일 이름. 글자 · 숫자 · 점 · 줄 말고는 %xxxx */
    static String nameOf(String key) {
        StringBuilder s = new StringBuilder();
        for (char c : key.toCharArray()) if (c < 128 && (Character.isLetterOrDigit(c) || c == '.' || c == '-' || c == '_')) s.append(c); else s.append(String.format("%%%04x", (int) c));
        return s.toString();
    }

    static String keyOf(String name) {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < name.length(); i++) if (name.charAt(i) == '%') { s.append((char) Integer.parseInt(name.substring(i + 1, i + 5), 16)); i += 4; } else s.append(name.charAt(i));
        return s.toString();
    }
}
