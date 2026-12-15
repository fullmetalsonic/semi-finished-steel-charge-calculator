package com.sojaecalc;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.JavascriptInterface;

public final class AndroidBridge {
    private static final String PREFS = "calculator_state";
    private static final String NOTIFICATION_PERMISSION_ASKED = "notification_permission_asked";
    private final Activity hostActivity;
    private final Context appContext;

    public AndroidBridge(Activity hostActivity) {
        this.hostActivity = hostActivity;
        this.appContext = hostActivity.getApplicationContext();
    }

    @JavascriptInterface
    public void updateConfig(int targetHour, int targetMinute, String schedule, double checkMinutes, boolean alarmOn, int alarmThreshold, String language) {
        CalcForegroundService.updateConfig(appContext, targetHour, targetMinute, schedule, checkMinutes, alarmOn, alarmThreshold, language);
    }

    @JavascriptInterface
    public void openReleases() {
        android.content.Intent intent = new android.content.Intent(android.content.Intent.ACTION_VIEW,
            android.net.Uri.parse("https://github.com/fullmetalsonic/semi-finished-steel-charge-calculator/releases/latest"));
        hostActivity.runOnUiThread(() -> {
            try { hostActivity.startActivity(intent); }
            catch (android.content.ActivityNotFoundException ignored) { /* No browser installed. */ }
        });
    }

    @JavascriptInterface
    public void requestNotificationPermission() {
        hostActivity.runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                    && hostActivity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                    && !appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(NOTIFICATION_PERMISSION_ASKED, false)) {
                appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                    .putBoolean(NOTIFICATION_PERMISSION_ASKED, true)
                    .apply();
                hostActivity.requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 100);
            }
        });
    }
}
