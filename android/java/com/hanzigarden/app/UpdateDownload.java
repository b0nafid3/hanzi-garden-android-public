package com.hanzigarden.app;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import android.os.SystemClock;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;

final class UpdateDownload {
    private static final long MAX_APK_SIZE = 100L * 1024 * 1024;
    private static final String PUBLIC_PREFIX = "https://github.com/b0nafid3/hanzi-garden-android-public/releases/download/";

    static void stage(Context context, String address, String accessCode, String expectedDigest, long expectedSize)
            throws IOException, PackageManager.NameNotFoundException, NoSuchAlgorithmException {
        if (!expectedDigest.matches("[0-9a-fA-F]{64}") || expectedSize < 1 || expectedSize > MAX_APK_SIZE ||
                accessCode.length() > 512 || accessCode.contains("\r") || accessCode.contains("\n")) {
            throw new IOException("Invalid release metadata");
        }
        URL url = new URL(address);
        boolean privateFeed = !accessCode.isEmpty();
        if (privateFeed ? !proxyAsset(url) : !address.startsWith(PUBLIC_PREFIX)) {
            throw new IOException("Unsupported update source");
        }

        File apk = UpdateFiles.apk(context);
        File directory = apk.getParentFile();
        if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("No update storage");
        File temporary = File.createTempFile("garden-update-", ".apk", directory);
        try {
            download(url, accessCode, temporary, expectedDigest, expectedSize);
            verifyPackage(context, temporary);
            Files.move(temporary.toPath(), apk.toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } finally {
            Files.deleteIfExists(temporary.toPath());
        }
    }

    private static boolean proxyAsset(URL url) {
        boolean loopback = "http".equals(url.getProtocol()) &&
                ("localhost".equals(url.getHost()) || "127.0.0.1".equals(url.getHost()));
        return ("https".equals(url.getProtocol()) || loopback) && url.getUserInfo() == null &&
                url.getQuery() == null && url.getRef() == null && url.getPath().matches(".*/api/updates/assets/[1-9][0-9]*");
    }

    private static boolean releaseRedirect(URL url) {
        String host = url.getHost();
        return "https".equals(url.getProtocol()) && url.getUserInfo() == null &&
                (host.equals("github.com") || host.endsWith(".githubusercontent.com"));
    }

    private static void download(URL url, String accessCode, File file, String expectedDigest, long expectedSize)
            throws IOException, NoSuchAlgorithmException {
        for (int redirects = 0; redirects < 5; redirects++) {
            HttpURLConnection connection = (HttpURLConnection) url.openConnection();
            connection.setConnectTimeout(12000);
            connection.setReadTimeout(12000);
            connection.setInstanceFollowRedirects(false);
            connection.setRequestProperty("Accept", UpdateFiles.MIME);
            if (!accessCode.isEmpty()) connection.setRequestProperty("Authorization", "Bearer " + accessCode);
            try {
                int status = connection.getResponseCode();
                if (status >= 300 && status < 400) {
                    String location = connection.getHeaderField("Location");
                    if (!accessCode.isEmpty() || location == null) throw new IOException("Unexpected redirect");
                    url = new URL(url, location);
                    if (!releaseRedirect(url)) throw new IOException("Invalid release redirect");
                    continue;
                }
                if (status != HttpURLConnection.HTTP_OK) throw new IOException("APK download unavailable");
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                long received = 0;
                long deadline = SystemClock.elapsedRealtime() + 120000;
                try (InputStream from = connection.getInputStream(); FileOutputStream to = new FileOutputStream(file)) {
                    byte[] bytes = new byte[16384];
                    int length;
                    while ((length = from.read(bytes)) != -1) {
                        received += length;
                        if (received > expectedSize || SystemClock.elapsedRealtime() > deadline) throw new IOException("Invalid download");
                        digest.update(bytes, 0, length);
                        to.write(bytes, 0, length);
                    }
                }
                if (received != expectedSize || !hex(digest.digest()).equalsIgnoreCase(expectedDigest)) {
                    throw new IOException("APK integrity check failed");
                }
                return;
            } finally {
                connection.disconnect();
            }
        }
        throw new IOException("Too many redirects");
    }

    private static String hex(byte[] bytes) {
        StringBuilder result = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) result.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        return result.toString();
    }

    private static void verifyPackage(Context context, File apk)
            throws IOException, PackageManager.NameNotFoundException {
        PackageManager manager = context.getPackageManager();
        boolean modern = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P;
        int flags = modern ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo installed = manager.getPackageInfo(context.getPackageName(), flags);
        PackageInfo candidate = manager.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
        if (candidate == null || !installed.packageName.equals(candidate.packageName)) throw new IOException("Wrong app");
        long installedVersion = modern ? installed.getLongVersionCode() : installed.versionCode;
        long candidateVersion = modern ? candidate.getLongVersionCode() : candidate.versionCode;
        Signature[] installedSignatures = modern ? installed.signingInfo.getApkContentsSigners() : installed.signatures;
        Signature[] candidateSignatures = modern && candidate.signingInfo != null ?
                candidate.signingInfo.getApkContentsSigners() : candidate.signatures;
        if (candidateVersion <= installedVersion || candidateSignatures == null || candidateSignatures.length == 0 ||
                !new HashSet<>(Arrays.asList(installedSignatures)).equals(new HashSet<>(Arrays.asList(candidateSignatures)))) {
            throw new IOException("APK is not a signed upgrade");
        }
    }
}
