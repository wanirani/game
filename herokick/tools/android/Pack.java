// tools/android/Pack.java — build.mjs 가 java 로 바로 돌리는 도구 하나: 파일들을 APK 로 묶고 서명한다 (docs/ANDROID.md).
//   java -cp apksig.jar Pack.java <link.apk> <classes.dex> <www 폴더> <나올 apk> <열쇠 p12> <비밀번호 파일> <minSdk>
// 이미 눌러 담긴 것(그림 · 소리 · 영상 · 글꼴)과 resources.arsc 는 그대로, 글로 된 것(js · css · json · glb)은 눌러 담는다. 시각은 모두 같게 적는다: 같은 재료면 같은 파일이 나온다.
// 비밀번호는 파일에서만 읽고 어디에도 찍지 않는다. 서명은 v2 와 v3 (안드로이드 8 부터라 v1 은 필요 없다). 자리 맞춤은 apksig 가 한다: 그대로 담은 것은 4 바이트, .so 는 16 KB (이 앱에는 .so 가 없다).

import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipOutputStream;

@SuppressWarnings("deprecation")
public class Pack {
    static final String STORE = ".*\\.(webp|png|jpe?g|mp3|mp4|m4a|ogg|woff2|arsc)$";
    static final long WHEN = 1767225600000L;                              // 2026-01-01

    static void add(ZipOutputStream out, String name, byte[] data) throws Exception {
        ZipEntry e = new ZipEntry(name);
        e.setLastModifiedTime(java.nio.file.attribute.FileTime.fromMillis(WHEN));
        e.setTimeLocal(java.time.LocalDateTime.of(2026, 1, 1, 0, 0));
        if (name.matches(STORE)) {
            CRC32 c = new CRC32();
            c.update(data);
            e.setMethod(ZipEntry.STORED);
            e.setSize(data.length);
            e.setCompressedSize(data.length);
            e.setCrc(c.getValue());
        }
        out.putNextEntry(e);
        out.write(data);
        out.closeEntry();
    }

    public static void main(String[] a) throws Exception {
        File raw = File.createTempFile("pack", ".apk", new File(a[3]).getAbsoluteFile().getParentFile());
        try {
            try (ZipOutputStream out = new ZipOutputStream(new FileOutputStream(raw)); ZipFile link = new ZipFile(a[0])) {
                out.setLevel(9);
                for (ZipEntry e : Collections.list(link.entries())) try (InputStream in = link.getInputStream(e)) { add(out, e.getName(), in.readAllBytes()); }
                add(out, "classes.dex", Files.readAllBytes(Path.of(a[1])));
                Path www = Path.of(a[2]);
                try (Stream<Path> s = Files.walk(www)) {
                    for (Path p : s.filter(Files::isRegularFile).sorted().collect(Collectors.toList())) add(out, "assets/www/" + www.relativize(p).toString().replace(File.separatorChar, '/'), Files.readAllBytes(p));
                }
            }
            char[] pass = new String(Files.readAllBytes(Path.of(a[5])), StandardCharsets.UTF_8).strip().toCharArray();
            KeyStore ks = KeyStore.getInstance("PKCS12");
            try (FileInputStream in = new FileInputStream(a[4])) { ks.load(in, pass); } catch (java.io.IOException e) { System.err.println("열쇠를 열 수 없습니다: 파일이나 비밀번호를 확인하세요"); System.exit(2); }
            String alias = null;
            for (String x : Collections.list(ks.aliases())) if (ks.isKeyEntry(x)) alias = x;
            X509Certificate cert = (X509Certificate) ks.getCertificate(alias);
            int min = Integer.parseInt(a[6]);
            new ApkSigner.Builder(List.of(new ApkSigner.SignerConfig.Builder("key", (PrivateKey) ks.getKey(alias, pass), List.of(cert)).build()))
                .setInputApk(raw).setOutputApk(new File(a[3])).setMinSdkVersion(min)
                .setV1SigningEnabled(false).setV2SigningEnabled(true).setV3SigningEnabled(true).setV4SigningEnabled(false).setCreatedBy("pack").build().sign();
            ApkVerifier.Result r = new ApkVerifier.Builder(new File(a[3])).setMinCheckedPlatformVersion(min).build().verify();
            if (!r.isVerified()) { System.err.println("서명 확인 실패: " + r.getErrors()); System.exit(3); }
            StringBuilder h = new StringBuilder();
            for (byte b : MessageDigest.getInstance("SHA-256").digest(cert.getEncoded())) h.append(String.format("%02x", b));
            System.out.println("서명 v2=" + r.isVerifiedUsingV2Scheme() + " v3=" + r.isVerifiedUsingV3Scheme() + " 인증서 sha256=" + h);
        } finally {
            raw.delete();
        }
    }
}
