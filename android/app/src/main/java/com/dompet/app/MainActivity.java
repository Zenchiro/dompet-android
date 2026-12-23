package com.dompet.app;

import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.IOException;
import java.util.Map;

public class MainActivity extends BridgeActivity {

    private static final String PREFS_NAME = "dompet_prefs";
    private static final String KEY_BAR_COLOR = "system_bar_color";
    private static final String KEY_LIGHT_ICONS = "system_bar_light_icons";
    private static final String DEFAULT_BAR_COLOR = "#F3F4F3";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String savedColor = prefs.getString(KEY_BAR_COLOR, DEFAULT_BAR_COLOR);
        boolean savedLightIcons = prefs.getBoolean(KEY_LIGHT_ICONS, true);
        applySystemBars(savedColor, savedLightIcons);

        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().addJavascriptInterface(new DompetNativeBridge(), "DompetNative");
            bridge.getWebView().setWebViewClient(new BridgeWebViewClient(bridge) {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                    Uri url = request.getUrl();
                    String path = url != null ? url.getPath() : null;
                    if (path != null && !path.equals("/") && !path.contains(".")) {
                        String clean = path.replaceAll("^/+|/+$", "");
                        String candidateAsset = "public/" + clean + "/index.html";
                        if (assetExists(candidateAsset)) {
                            Uri rewritten = url.buildUpon().path("/" + clean + "/index.html").build();
                            WebResourceRequest wrapped = new WebResourceRequest() {
                                @Override public Uri getUrl() { return rewritten; }
                                @Override public boolean isForMainFrame() { return request.isForMainFrame(); }
                                @Override public boolean isRedirect() { return request.isRedirect(); }
                                @Override public boolean hasGesture() { return request.hasGesture(); }
                                @Override public String getMethod() { return request.getMethod(); }
                                @Override public Map<String, String> getRequestHeaders() { return request.getRequestHeaders(); }
                            };
                            return super.shouldInterceptRequest(view, wrapped);
                        }
                    }
                    return super.shouldInterceptRequest(view, request);
                }
            });
        }
    }

    @SuppressWarnings("deprecation")
    private void applySystemBars(String hexColor, boolean lightIcons) {
        int color;
        try {
            color = Color.parseColor(hexColor);
        } catch (IllegalArgumentException e) {
            color = Color.parseColor(DEFAULT_BAR_COLOR);
        }

        Window window = getWindow();
        View decor = window.getDecorView();
        decor.setBackgroundColor(color);
        View content = findViewById(android.R.id.content);
        if (content != null) {
            content.setBackgroundColor(color);
        }

        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decor);
        if (controller != null) {
            controller.setAppearanceLightStatusBars(lightIcons);
            controller.setAppearanceLightNavigationBars(lightIcons);
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            window.setStatusBarColor(color);
            window.setNavigationBarColor(color);
        }
    }

    private class DompetNativeBridge {
        @JavascriptInterface
        public void setSystemBars(String hexColor, boolean lightIcons) {
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putString(KEY_BAR_COLOR, hexColor)
                .putBoolean(KEY_LIGHT_ICONS, lightIcons)
                .apply();
            runOnUiThread(() -> applySystemBars(hexColor, lightIcons));
        }
    }

    private boolean assetExists(String assetPath) {
        try {
            getAssets().open(assetPath).close();
            return true;
        } catch (IOException e) {
            return false;
        }
    }
}
