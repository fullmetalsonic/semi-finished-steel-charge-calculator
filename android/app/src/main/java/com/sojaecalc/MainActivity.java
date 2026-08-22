package com.sojaecalc;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.Gravity;
import android.widget.TextView;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.annotation.NonNull;
import androidx.webkit.WebResourceErrorCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;

public final class MainActivity extends Activity {
    private static final String TAG = "SojaeCalc";
    private static final String APP_ASSET_URL = "https://appassets.androidplatform.net/assets/index.html";
    private WebView webView;

    @Override
    @SuppressLint("SetJavaScriptEnabled") // 앱에 포함된 WebViewAssetLoader 번들만 로드한다.
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        boolean isDebugBuild = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(isDebugBuild);

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();
        webView.setWebViewClient(new LocalAssetWebViewClient(assetLoader));
        webView.setWebChromeClient(new android.webkit.WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage message) {
                Log.e(TAG, "WebView " + message.messageLevel() + ": " + message.message()
                    + " (" + message.sourceId() + ":" + message.lineNumber() + ")");
                return true;
            }
        });
        webView.addJavascriptInterface(new AndroidBridge(getApplicationContext()), "AndroidBridge");
        webView.loadUrl(APP_ASSET_URL);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 100);
        } else {
            startCalculatorService();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 100) startCalculatorService();
    }

    private void startCalculatorService() {
        Intent intent = new Intent(this, CalcForegroundService.class);
        startForegroundService(intent);
    }

    private void showLoadError() {
        Log.e(TAG, "WebView main-frame load failed");
        TextView message = new TextView(this);
        message.setText(R.string.webview_load_error);
        message.setTextSize(18);
        message.setTextColor(0xFF1B2733);
        message.setGravity(Gravity.CENTER);
        message.setPadding(48, 48, 48, 48);
        setContentView(message);
    }

    private final class LocalAssetWebViewClient extends WebViewClientCompat {
        private final WebViewAssetLoader assetLoader;

        LocalAssetWebViewClient(WebViewAssetLoader assetLoader) {
            this.assetLoader = assetLoader;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(
                @NonNull WebView view,
                @NonNull WebResourceRequest request) {
            return assetLoader.shouldInterceptRequest(request.getUrl());
        }

        @Override
        public void onReceivedError(
                @NonNull WebView view,
                @NonNull WebResourceRequest request,
                @NonNull WebResourceErrorCompat error) {
            if (request.isForMainFrame()) {
                showLoadError();
            }
        }

        @Override
        public boolean onRenderProcessGone(@NonNull WebView view, @NonNull RenderProcessGoneDetail detail) {
            Log.e(TAG, "WebView renderer stopped; didCrash=" + detail.didCrash());
            view.destroy();
            webView = null;
            showLoadError();
            return true;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
