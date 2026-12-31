package kr.pungun.footkick;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Base64;

/**
 * SaveShelf.java 를 컴퓨터에서 그대로 돌린다 (tools/android/proof.mjs 가 부른다. 앱에는 들어가지 않는다).
 *   test <빈 폴더>   적는 일의 어느 걸음에서 죽어도 옛 저장이나 새 저장이 온전히 남는지, 깨진 파일 · 꽉 찬 저장소에서 어떻게 되는지
 *   serve <폴더>     한 줄에 하나씩 시킨다: I | R 열쇠 | W 번호 열쇠 글 | D 번호 열쇠 (열쇠와 글은 base64). 책상에서 앱을 흉내 낼 때 쓴다
 */
public final class ShelfProof {
    private static int pass, fail;
    private static void check(String name, boolean ok, String info) { if (ok) pass++; else { fail++; System.out.println("FAIL shelf: " + name + " " + info); } }

    public static void main(String[] a) throws Exception {
        if (a[0].equals("serve")) serve(new File(a[1])); else { test(new File(a[1])); System.out.println((fail == 0 ? "PASS" : "FAIL") + " shelf " + pass + "/" + (pass + fail)); }
        System.exit(fail == 0 ? 0 : 1);
    }

    private static void serve(File dir) throws IOException {
        SaveShelf s = new SaveShelf(dir);
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.US_ASCII));
        for (String l; (l = in.readLine()) != null; ) {
            String[] w = l.split(" ", -1);
            String out;
            try {
                if (w[0].equals("I")) out = enc(s.index());
                else if (w[0].equals("R")) { String v = s.read(dec(w[1])); out = v == null ? "-" : enc(v); } else out = String.valueOf(s.write(dec(w[2]), w[0].equals("D") ? null : dec(w[3]), Long.parseLong(w[1])));
            } catch (IOException e) { out = "0"; }
            System.out.println(out);
            System.out.flush();
        }
    }
    private static String enc(String s) { return "=" + Base64.getEncoder().encodeToString(s.getBytes(StandardCharsets.UTF_8)); }
    private static String dec(String s) { return new String(Base64.getDecoder().decode(s), StandardCharsets.UTF_8); }

    private static void clean(File d) throws IOException { File[] f = d.listFiles(); if (f != null) for (File x : f) Files.delete(x.toPath()); d.mkdirs(); }
    private static void put(File f, byte[] b, int n) throws IOException { try (FileOutputStream o = new FileOutputStream(f)) { o.write(b, 0, n); } }

    private static void test(File dir) throws IOException {
        final String K = "herokick.career.1", A = "{\"이름\":\"처음\"}", B = "{\"이름\":\"" + "나중".repeat(3000) + "\"}";
        clean(dir);
        SaveShelf s = new SaveShelf(dir);
        check("처음에는 비어 있다", s.index().isEmpty() && s.read(K) == null, "");
        long one = s.write(K, A, 0), two = s.write(K, B, 0);
        check("번호가 커진다", two > one && one > 0, one + " " + two);
        check("웹 화면의 번호가 더 크면 그 위로", s.write(K, B, 40) == 41, "");
        check("다시 열어도 그대로", B.equals(new SaveShelf(dir).read(K)) && new SaveShelf(dir).index().equals("41 0 " + K + "\n"), new SaveShelf(dir).index());
        s.write(K, null, 0);
        check("지운 자리도 적힌다", new SaveShelf(dir).read(K) == null && new SaveShelf(dir).index().startsWith("42 1 "), "");
        s.write("herokick.값 %/..", "x", 0);
        check("이상한 열쇠도 폴더를 벗어나지 않는다", "x".equals(new SaveShelf(dir).read("herokick.값 %/..")) && new File(dir, "herokick.%ac12%0020%0025%002f...sav").isFile(), "");

        // 옛 저장 A 위에 B 를 적다가 죽는다: ① 새 파일을 k 바이트까지 ② 다 적고 ③ 옛 파일의 이름을 바꾸고 ④ 끝
        clean(dir);
        s = new SaveShelf(dir);
        s.write(K, "더 옛것", 0); s.write(K, A, 0);
        byte[] sav = Files.readAllBytes(new File(dir, K + ".sav").toPath()), old = Files.readAllBytes(new File(dir, K + ".old").toPath());
        s.write(K, B, 0);
        byte[] fresh = Files.readAllBytes(new File(dir, K + ".sav").toPath());
        int bad = 0, n = 0;
        for (int k = 0; k <= fresh.length + 2; k += k < 60 || k > fresh.length - 60 ? 1 : 997) {
            clean(dir);
            put(new File(dir, K + ".new"), fresh, Math.min(k, fresh.length));
            if (k <= fresh.length + 1) put(new File(dir, K + (k <= fresh.length ? ".sav" : ".old")), sav, sav.length);
            if (k <= fresh.length) put(new File(dir, K + ".old"), old, old.length);
            if (k == fresh.length + 2) { Files.move(new File(dir, K + ".new").toPath(), new File(dir, K + ".sav").toPath()); put(new File(dir, K + ".old"), sav, sav.length); }
            SaveShelf t = new SaveShelf(dir);
            String want = k < fresh.length ? A : B, idx = t.index(), got = t.read(K);
            long next = t.write(K, "그다음", 0);
            String then = new SaveShelf(dir).read(K);
            n++;
            if (!want.equals(got) || !idx.startsWith((k < fresh.length ? "2" : "3") + " 0 ") || next != (k < fresh.length ? 3 : 4) || !"그다음".equals(then)) bad++;
        }
        check("어느 걸음에서 죽어도 옛것이나 새것이 온전하다", bad == 0, bad + "/" + n);

        clean(dir);
        s = new SaveShelf(dir);
        s.write(K, A, 0); s.write(K, B, 0);
        byte[] hurt = Files.readAllBytes(new File(dir, K + ".sav").toPath());
        hurt[hurt.length / 2] ^= 1;
        put(new File(dir, K + ".sav"), hurt, hurt.length);
        check("한 비트가 바뀐 저장은 버리고 앞의 것을 준다", A.equals(new SaveShelf(dir).read(K)), "");
        put(new File(dir, K + ".old"), hurt, 3);
        check("둘 다 깨졌으면 없다고 한다", new SaveShelf(dir).read(K) == null && new SaveShelf(dir).index().isEmpty(), "");

        // 적을 수 없는 곳: 새 파일의 자리에 폴더가 있다
        clean(dir);
        s = new SaveShelf(dir);
        s.write(K, A, 0);
        new File(dir, K + ".new").mkdir();
        boolean threw = false;
        try { s.write(K, B, 0); } catch (IOException e) { threw = true; }
        new File(dir, K + ".new").delete();
        check("못 적으면 알리고, 옛 저장은 그대로다", threw && A.equals(s.read(K)) && A.equals(new SaveShelf(dir).read(K)), "");
        if (new File("/dev/full").exists()) {                              // 꽉 찬 저장소: 새 파일의 자리를 늘 꽉 찬 장치로 잇는다
            Files.createSymbolicLink(new File(dir, K + ".new").toPath(), new File("/dev/full").toPath());
            threw = false;
            try { s.write(K, B, 0); } catch (IOException e) { threw = true; }
            check("저장소가 꽉 차도 옛 저장은 그대로다", threw && A.equals(s.read(K)) && A.equals(new SaveShelf(dir).read(K)) && s.write(K, B, 0) == 2, "");
        }
    }
}
