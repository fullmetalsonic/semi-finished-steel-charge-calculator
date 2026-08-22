package com.sojaecalc;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import java.util.Calendar;
import java.util.Locale;

public final class CalcForegroundService extends Service {
    private static final String CHANNEL_ID = "sojae_calc_status";
    private static final int NOTIFICATION_ID = 1001;
    private static final String PREFS = "calculator_state";
    private static final int DEFAULT_ALARM_THRESHOLD = 100;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final AlertVibration alertVibration = new AlertVibration();
    private boolean alarmFired;
    private String channelLanguage = "";
    private final Runnable ticker = new Runnable() {
        @Override public void run() {
            updateNotification();
            handler.postDelayed(this, 1_000);
        }
    };

    public static void updateConfig(Context context, int targetHour, int targetMinute, double pitchSeconds, double checkMinutes, boolean alarmOn, int alarmThreshold, String language) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putInt("targetHour", Math.max(0, Math.min(23, targetHour)))
            .putInt("targetMinute", Math.max(0, Math.min(59, targetMinute)))
            .putFloat("pitchSeconds", (float) Math.max(1, pitchSeconds))
            .putFloat("checkMinutes", (float) Math.max(0, checkMinutes))
            .putBoolean("alarmOn", alarmOn)
            .putInt("alarmThreshold", Math.max(1, Math.min(1_000_000, alarmThreshold)))
            .putString("language", "en".equals(language) ? "en" : "ko")
            .apply();

        Intent serviceIntent = new Intent(context, CalcForegroundService.class);
        if (alarmOn) {
            context.startForegroundService(serviceIntent);
        } else {
            context.stopService(serviceIntent);
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager != null) manager.cancel(NOTIFICATION_ID);
            AlertSignal.cancel(context);
        }
    }

    @Override public void onCreate() {
        super.onCreate();
        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        ensureChannel(prefs);
        boolean english = isEnglish(prefs);
        startForeground(NOTIFICATION_ID, buildNotification(
            english ? "Waiting for calculation" : "계산 대기 중",
            english ? "Set the target finish time in the app." : "앱에서 목표 종료 시각을 설정하세요."
        ));
        handler.post(ticker);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) { return START_STICKY; }
    @Override public IBinder onBind(Intent intent) { return null; }
    @Override public void onDestroy() {
        handler.removeCallbacks(ticker);
        alertVibration.cancel();
        stopForeground(STOP_FOREGROUND_REMOVE);
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.cancel(NOTIFICATION_ID);
        AlertSignal.cancel(this);
        super.onDestroy();
    }

    private void updateNotification() {
        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        ensureChannel(prefs);
        Calendar now = Calendar.getInstance();
        Calendar target = (Calendar) now.clone();
        target.set(Calendar.HOUR_OF_DAY, prefs.getInt("targetHour", 18));
        target.set(Calendar.MINUTE, prefs.getInt("targetMinute", 25));
        target.set(Calendar.SECOND, 0);
        target.set(Calendar.MILLISECOND, 0);
        if (!target.after(now)) target.add(Calendar.DATE, 1);

        double pitch = Math.max(1, prefs.getFloat("pitchSeconds", 88));
        double checkSeconds = Math.max(0, prefs.getFloat("checkMinutes", 0)) * 60;
        int required = Math.max(0, (int) Math.floor(((target.getTimeInMillis() - now.getTimeInMillis()) / 1000.0 - checkSeconds) / pitch));
        int alarmThreshold = Math.max(1, prefs.getInt("alarmThreshold", DEFAULT_ALARM_THRESHOLD));
        boolean warning = prefs.getBoolean("alarmOn", false) && required > 0 && required <= alarmThreshold;
        boolean english = isEnglish(prefs);
        if (!warning) {
            alarmFired = false;
            AlertSignal.cancel(this);
        }
        String title = warning
            ? (english ? "Final material check required" : "잔량 최종 확인 필요")
            : (english ? "Required charges: " + required : "필요 소재 수 : " + required + "본");
        String body = warning
            ? (english ? "About " + required + " charges remain until the target finish time." : "목표 종료까지 약 " + required + "본 남았습니다.")
            : (english ? "Charges to load until the target finish time" : "목표 종료 시각까지 장입할 소재 수");
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.notify(NOTIFICATION_ID, buildNotification(title, body));
        if (warning && !alarmFired) {
            alarmFired = true;
            AlertSignal.show(this, english, required);
            alertVibration.start(this);
        }
    }

    private Notification buildNotification(String title, String body) {
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_sojae)
            .setContentTitle(title)
            .setContentText(body)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .build();
    }

    private void createChannel() {
        boolean english = isEnglish(getSharedPreferences(PREFS, MODE_PRIVATE));
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            english ? "Steel Charge Calculator" : "소재 잔량 계산기",
            NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription(english ? "Live required-charge display and material check alerts" : "필요 소재 수 실시간 표시 및 잔량 확인 알림");
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.createNotificationChannel(channel);
    }

    private void ensureChannel(SharedPreferences prefs) {
        String language = isEnglish(prefs) ? "en" : "ko";
        if (language.equals(channelLanguage)) return;
        channelLanguage = language;
        createChannel();
    }

    private boolean isEnglish(SharedPreferences prefs) {
        String fallback = Locale.getDefault().getLanguage().equals("ko") ? "ko" : "en";
        return "en".equals(prefs.getString("language", fallback));
    }

}
