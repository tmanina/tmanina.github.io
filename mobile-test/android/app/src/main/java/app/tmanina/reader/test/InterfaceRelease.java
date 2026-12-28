package app.tmanina.reader.test;

import java.io.*;
import java.security.*;
import java.security.spec.X509EncodedKeySpec;
import java.util.Locale;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import static java.nio.charset.StandardCharsets.UTF_8;

final class InterfaceRelease {
    final int apk, minimum, ui, size;
    final String digest, notes;

    InterfaceRelease(byte[] publicKey, byte[] signature, byte[] payload) throws Exception {
        Signature verifier = Signature.getInstance("SHA256withRSA");
        verifier.initVerify(KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(publicKey)));
        verifier.update(payload);
        if (!verifier.verify(signature)) throw new SignatureException();
        String[] fields = new String(payload, UTF_8).split("\n");
        if (fields.length != 7 || !"tmanina-test-v1".equals(fields[0])) throw new IOException();
        apk = Integer.parseInt(fields[1]);
        minimum = Integer.parseInt(fields[2]);
        ui = Integer.parseInt(fields[3]);
        size = Integer.parseInt(fields[4]);
        digest = fields[5];
        notes = fields[6];
        if (minimum < 17 || apk < minimum || ui < 1700 || size < 0 || size > 20*1024*1024 ||
            (size > 0 && !digest.matches("[0-9a-f]{64}"))) throw new IOException();
    }

    void unpack(File archive, File target) throws Exception {
        if (archive.length() != size || size == 0) throw new IOException();
        MessageDigest hash = MessageDigest.getInstance("SHA-256");
        byte[] buffer = new byte[32768];
        try (InputStream in = new FileInputStream(archive)) {
            for (int n; (n = in.read(buffer)) != -1;) hash.update(buffer, 0, n);
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : hash.digest()) hex.append(String.format(Locale.ROOT, "%02x", b));
        if (!digest.equals(hex.toString())) throw new IOException();
        if (!target.mkdir()) throw new IOException();
        String root = target.getCanonicalPath() + File.separator;
        int total = 0, entries = 0;
        try (ZipInputStream in = new ZipInputStream(new BufferedInputStream(new FileInputStream(archive)))) {
            for (ZipEntry entry; (entry = in.getNextEntry()) != null;) {
                File file = new File(target, entry.getName());
                if (++entries > 3000 || !file.getCanonicalPath().startsWith(root) || file.exists() ||
                    entry.isDirectory() || entry.getName().toLowerCase(Locale.ROOT).matches(".*\\.(apk|dex|jar|so|class)$"))
                    throw new IOException();
                File parent = file.getParentFile();
                if (!parent.isDirectory() && !parent.mkdirs()) throw new IOException();
                try (OutputStream out = new FileOutputStream(file)) {
                    for (int n; (n = in.read(buffer)) != -1;) {
                        total += n;
                        if (total > 64*1024*1024) throw new IOException();
                        out.write(buffer, 0, n);
                    }
                }
            }
        }
        if (!new File(target, "index.html").isFile() || !new File(target, "_next/static").isDirectory())
            throw new IOException();
    }
}
