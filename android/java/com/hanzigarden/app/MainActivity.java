package com.hanzigarden.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Collections;
import org.json.JSONArray;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String BASE_URL = "https://" + HOST + "/app/";
    private static final int SPEECH_REQUEST = 11;
    private static final int EXPORT_REQUEST = 12;
    private static final int INSTALL_SETTINGS_REQUEST = 13;

    private WebView web;
    private TextToSpeech voice;
    private boolean mandarinReady;
    private boolean listening;
    private boolean downloadingUpdate;
    private String pendingExport;

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (savedInstanceState != null) pendingExport = savedInstanceState.getString("pendingExport");

        int paper = Color.WHITE;
        getWindow().setStatusBarColor(paper);
        getWindow().setNavigationBarColor(paper);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);

        web = new WebView(this);
        web.setBackgroundColor(paper);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "Garden");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith(BASE_URL);
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!HOST.equals(url.getHost())) return null;
                String path = url.getPath();
                if (path == null || !path.startsWith("/app/") || path.contains("..") || path.contains("\\")) return unavailable();
                try {
                    String type = "text/plain";
                    if (path.endsWith(".html")) type = "text/html";
                    else if (path.endsWith(".js")) type = "text/javascript";
                    else if (path.endsWith(".css")) type = "text/css";
                    else if (path.endsWith(".png")) type = "image/png";
                    else if (path.endsWith(".webp")) type = "image/webp";
                    else if (path.endsWith(".woff2")) type = "font/woff2";
                    return new WebResourceResponse(type, type.startsWith("text/") ? "UTF-8" : null,
                            200, "OK", Collections.singletonMap("Content-Security-Policy",
                            "default-src 'self'; connect-src https: http://127.0.0.1:* http://localhost:*; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-src 'none'; base-uri 'none'"),
                            getAssets().open(path.substring(1)));
                } catch (IOException missingAsset) {
                    return unavailable();
                }
            }
        });
        setContentView(web);
        web.loadUrl(BASE_URL + "index.html");
        voice = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS && voice != null) {
                mandarinReady = voice.setLanguage(Locale.SIMPLIFIED_CHINESE) >= TextToSpeech.LANG_AVAILABLE;
                voice.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { talking(true); }
                    @Override public void onDone(String id) { talking(false); }
                    @Override public void onError(String id) { talking(false); }
                });
            }
        });
    }

    private WebResourceResponse unavailable() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(),
                new ByteArrayInputStream(new byte[0]));
    }

    private void talking(boolean active) {
        runOnUiThread(() -> {
            if (!isDestroyed()) web.evaluateJavascript("window.gardenTalking(" + active + ")", null);
        });
    }

    private void notice(String message) {
        web.evaluateJavascript("window.gardenNotice(" + JSONObject.quote(message) + ")", null);
    }

    private void updateStatus(String message) {
        if (!isDestroyed()) web.evaluateJavascript("window.gardenUpdateStatus?.(" + JSONObject.quote(message) + ")", null);
    }

    private void offerInstaller() {
        try {
            if (!getPackageManager().canRequestPackageInstalls()) {
                Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()));
                startActivityForResult(settings, INSTALL_SETTINGS_REQUEST);
                return;
            }
            Intent installer = new Intent(Intent.ACTION_VIEW);
            installer.setDataAndType(UpdateFiles.APK_URI, UpdateFiles.MIME);
            installer.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(installer);
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            updateStatus("Android could not open the update installer.");
        }
    }

    private final class Bridge {
        @JavascriptInterface public String versionName() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (PackageManager.NameNotFoundException missing) {
                return "";
            }
        }

        @JavascriptInterface public void downloadUpdate(String url, String accessCode, String digest, long size) {
            runOnUiThread(() -> {
                if (downloadingUpdate) return;
                downloadingUpdate = true;
                new Thread(() -> {
                    boolean staged = false;
                    try {
                        UpdateDownload.stage(getApplicationContext(), url, accessCode, digest, size);
                        staged = true;
                    } catch (IOException | PackageManager.NameNotFoundException | NoSuchAlgorithmException | RuntimeException failed) {
                        // The caller sees a single failure state without URL or access-code details.
                    }
                    final boolean valid = staged;
                    runOnUiThread(() -> {
                        downloadingUpdate = false;
                        if (isDestroyed()) return;
                        if (valid) {
                            updateStatus("Update downloaded. Follow Android’s installation prompts.");
                            offerInstaller();
                        } else {
                            updateStatus("Update download or verification failed. Check for updates and try again.");
                        }
                    });
                }, "HanziUpdate").start();
            });
        }

        @JavascriptInterface public void speak(String text, boolean slow) {
            runOnUiThread(() -> {
                if (!mandarinReady) {
                    notice("Install Mandarin in your Android text-to-speech settings.");
                    return;
                }
                voice.setSpeechRate(slow ? 0.65f : 0.88f);
                if (voice.speak(text, TextToSpeech.QUEUE_FLUSH, null, "mandarin") == TextToSpeech.ERROR) {
                    notice("Mandarin playback did not start.");
                }
            });
        }

        @JavascriptInterface public void listen() {
            runOnUiThread(() -> {
                if (listening) return;
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "zh-CN");
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
                try {
                    startActivityForResult(intent, SPEECH_REQUEST);
                    listening = true;
                } catch (ActivityNotFoundException unavailable) {
                    notice("Mandarin speech recognition is unavailable on this device.");
                }
            });
        }

        @JavascriptInterface public void exportDeck(String filename, String text) {
            runOnUiThread(() -> {
                if (pendingExport != null) return;
                pendingExport = text;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("text/tab-separated-values");
                intent.putExtra(Intent.EXTRA_TITLE, filename);
                try {
                    startActivityForResult(intent, EXPORT_REQUEST);
                } catch (ActivityNotFoundException unavailable) {
                    pendingExport = null;
                    notice("Android’s file picker is unavailable.");
                }
            });
        }
    }

    @Override protected void onSaveInstanceState(Bundle bundle) {
        bundle.putString("pendingExport", pendingExport);
        super.onSaveInstanceState(bundle);
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == INSTALL_SETTINGS_REQUEST) {
            if (getPackageManager().canRequestPackageInstalls()) offerInstaller();
            else updateStatus("Installation was declined. You can check for updates again.");
        } else if (requestCode == SPEECH_REQUEST) {
            listening = false;
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> answers = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (answers != null && !answers.isEmpty()) {
                    web.evaluateJavascript("window.gardenSpeech(" + new JSONArray(answers) + ")", null);
                }
            }
        } else if (requestCode == EXPORT_REQUEST) {
            String text = pendingExport;
            pendingExport = null;
            if (resultCode != RESULT_OK || data == null || data.getData() == null || text == null) return;
            try (OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) {
                if (out == null) throw new IOException("Document unavailable");
                out.write(text.getBytes(StandardCharsets.UTF_8));
                notice("Anki deck exported.");
            } catch (IOException | SecurityException failed) {
                notice("Could not save the Anki deck.");
            }
        }
    }

    @Override protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.gardenCheckForUpdates?.()", null);
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.gardenBack()", handled -> {
            if (!"true".equals(handled)) super.onBackPressed();
        });
    }

    @Override protected void onDestroy() {
        if (voice != null) voice.shutdown();
        web.removeJavascriptInterface("Garden");
        web.destroy();
        super.onDestroy();
    }
}
