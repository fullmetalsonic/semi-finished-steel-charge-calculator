package com.sojaecalc;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.JavascriptInterface;

public final class AndroidBridge {
    private final Activity hostActivity;
    private final Context appContext;

    public AndroidBridge(Activity hostActivity) {
        this.hostActivity = hostActivity;
        this.appContext = hostActivity.getApplicationContext();
    }

    @JavascriptInterface
    public void updateConfig(int targetHour, int targetMinute, double pitchSeconds, double checkMinutes, boolean alarmOn, int alarmThreshold, String language) {
        CalcForegroundService.updateConfig(appContext, targetHour, targetMinute, pitchSeconds, checkMinutes, alarmOn, alarmThreshold, language);
    }

    @JavascriptInterface
    public void requestNotificationPermission() {
        hostActivity.runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                    && hostActivity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                hostActivity.requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 100);
            }
        });
    }
}
