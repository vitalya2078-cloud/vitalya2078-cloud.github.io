package io.github.vitalya.pomoshnik;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.File;
import java.util.ArrayList;

/**
 * «Помощник» для телефона: чат с Помощником курса физики. Вся веб-часть лежит в APK и открывается
 * через https://appassets.androidplatform.net (так работают localStorage и fetch). Интернет приложению не нужен.
 * Системные вещи: фото с камеры и из галереи (через приложения телефона), вопрос голосом
 * (распознавание речи телефона), кнопка «Назад».
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/assets/web/index.html";
    private static final int REQ_FILE = 1, REQ_CAM = 2, REQ_VOICE = 3;
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private Uri camUri;
    private int insTop, insBot;   // высота строки состояния и нижней панели, в точках страницы
    private static final int PANEL = 0xFF181B20;   // цвет шапки и поля ввода - шторки того же цвета

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(PANEL);
        web = new WebView(this);
        web.setBackgroundColor(PANEL);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {   // рисуем до краёв: шапка и поле ввода сами уходят под шторки
            getWindow().setDecorFitsSystemWindows(false);
            getWindow().setStatusBarColor(0);
            getWindow().setNavigationBarColor(0);
            getWindow().setStatusBarContrastEnforced(false);
            getWindow().setNavigationBarContrastEnforced(false);
        } else {
            getWindow().setStatusBarColor(PANEL);
            getWindow().setNavigationBarColor(PANEL);
        }
        applyInsets(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "PomoshnikNative");

        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }
            @Override
            public void onPageFinished(WebView v, String url) { pushInsets(); }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOST.equals(r.getUrl().getHost());   // никуда, кроме своих файлов
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                try {
                    if (p.isCaptureEnabled()) {   // «Камера»: снимок в кэш приложения
                        File dir = new File(getCacheDir(), "cam");
                        dir.mkdirs();
                        File f = new File(dir, "photo.jpg");
                        camUri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                        Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, camUri)
                                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivityForResult(i, REQ_CAM);
                    } else {   // «Галерея»
                        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
                        startActivityForResult(Intent.createChooser(i, "Картинка с условием"), REQ_FILE);
                    }
                } catch (Exception e) {
                    fileCallback = null;
                    js("window.pmVoiceErr && pmVoiceErr('Не удалось открыть камеру или галерею')");
                    return false;
                }
                return true;
            }
        });
        if (state != null) web.restoreState(state); else web.loadUrl(START);
    }

    /** Мост для веб-части: вопрос голосом. */
    private class Bridge {
        @JavascriptInterface
        public boolean canListen() {
            return !getPackageManager().queryIntentActivities(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH), 0).isEmpty();
        }
        @JavascriptInterface
        public void listen() {
            runOnUiThread(() -> {
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                        .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ru-RU")
                        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "ru-RU")
                        .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
                        .putExtra(RecognizerIntent.EXTRA_PROMPT, "Говорите вопрос");
                try { startActivityForResult(i, REQ_VOICE); }
                catch (Exception e) { js("pmVoiceErr('На телефоне нет распознавания речи. Наберите вопрос или нажмите микрофон на клавиатуре.')"); }
            });
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_VOICE) {
            ArrayList<String> r = res == RESULT_OK && data != null ? data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
            if (r != null && !r.isEmpty()) js("pmVoice(" + JSONObject.quote(r.get(0)) + ")");
            else js("pmVoiceErr('')");
            return;
        }
        if (fileCallback == null) return;
        Uri[] out = null;
        if (req == REQ_CAM && res == RESULT_OK && camUri != null) out = new Uri[]{camUri};
        else if (req == REQ_FILE && res == RESULT_OK && data != null && data.getData() != null) out = new Uri[]{data.getData()};
        fileCallback.onReceiveValue(out);
        fileCallback = null;
    }

    private void pushInsets() {
        js("(function(s){s.setProperty('--sat','" + insTop + "px');s.setProperty('--sab','" + insBot + "px')})(document.documentElement.style)");
    }

    private void js(String code) { runOnUiThread(() -> web.evaluateJavascript(code, null)); }

    /** Приложение рисуется до краёв экрана: высоту шторок отдаём странице (--sat, --sab), от клавиатуры - отступаем. */
    @SuppressWarnings("deprecation")
    private void applyInsets(View v0) {
        v0.setOnApplyWindowInsetsListener((v, ins) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets b = ins.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets k = ins.getInsets(WindowInsets.Type.ime());
                v.setPadding(b.left, 0, b.right, k.bottom);
                float d = getResources().getDisplayMetrics().density;
                insTop = Math.round(b.top / d);
                insBot = k.bottom > 0 ? 0 : Math.round(b.bottom / d);
                pushInsets();
                return WindowInsets.CONSUMED;
            } else {
                v.setPadding(ins.getSystemWindowInsetLeft(), ins.getSystemWindowInsetTop(), ins.getSystemWindowInsetRight(), ins.getSystemWindowInsetBottom());
            }
            return ins;
        });
    }

    /** «Назад»: сначала закрыть меню, окно или панель кнопок в чате, потом - выйти. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.pmBack ? pmBack() : false", v -> { if (!"true".equals(v)) MainActivity.super.onBackPressed(); });
    }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
