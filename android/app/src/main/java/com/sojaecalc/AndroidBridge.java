package com.sojaecalc;

import android.content.Context;
import android.webkit.JavascriptInterface;

public final class AndroidBridge {
    private final Context appContext;

    public AndroidBridge(Context appContext) {
        this.appContext = appContext.getApplicationContext();
    }

    @JavascriptInterface
    public void updateConfig(int targetHour, int targetMinute, double pitchSeconds, double checkMinutes, boolean alarmOn, int alarmThreshold, String language) {
        CalcForegroundService.updateConfig(appContext, targetHour, targetMinute, pitchSeconds, checkMinutes, alarmOn, alarmThreshold, language);
    }
}
