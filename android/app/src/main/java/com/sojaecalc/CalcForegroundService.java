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
    private long firedTarget;
    private String channelLanguage = "";
    private final Runnable ticker = new Runnable() {
        @Override public void run() {
            updateNotification();
            handler.postDelayed(this, 1_000);
        }
    };

    public static void updateConfig(Context context, int targetHour, int targetMinute, String schedule, double checkMinutes, boolean alarmOn, int alarmThreshold, String language) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putInt("targetHour", Math.max(0, Math.min(23, targetHour)))
            .putInt("targetMinute", Math.max(0, Math.min(59, targetMinute)))
            .putString("schedule", schedule)
            .putFloat("checkMinutes", (float) Math.max(0, checkMinutes))
            .putBoolean("alarmOn", alarmOn)
            .putInt("alarmThreshold", Math.max(1, Math.min(1_000_000, alarmThreshold)))
            .putString("language", LocalizedText.language(language))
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
        String language = language(prefs);
        startForeground(NOTIFICATION_ID, buildNotification(
            LocalizedText.waitingTitle(language),
            LocalizedText.waitingBody(language)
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

        long nowSeconds = now.getTimeInMillis() / 1000;
        double available = target.getTimeInMillis() / 1000 - nowSeconds;
        int required;
        try {
            org.json.JSONObject snapshot = new org.json.JSONObject(prefs.getString("schedule", "{}"));
            org.json.JSONArray runs = snapshot.getJSONArray("rows");
            double[][] rows = new double[runs.length()][5];
            for (int i = 0; i < rows.length; i++) {
                org.json.JSONArray run = runs.getJSONArray(i);
                for (int j = 0; j < rows[i].length; j++) rows[i][j] = run.getDouble(j);
            }
            double elapsed = snapshot.getBoolean("auto") ? Math.max(0, nowSeconds - snapshot.getLong("at")) : 0;
            required = ChargePlan.required(rows, elapsed, available);
        } catch (org.json.JSONException | IllegalArgumentException invalidSchedule) {
            return;
        }
        int alarmThreshold = Math.max(1, prefs.getInt("alarmThreshold", DEFAULT_ALARM_THRESHOLD));
        boolean warning = prefs.getBoolean("alarmOn", false) && required > 0 && required <= alarmThreshold;
        String language = language(prefs);
        if (!warning) {
            firedTarget = 0;
            alertVibration.cancel();
            AlertSignal.cancel(this);
        }
        String title = warning
            ? LocalizedText.alertTitle(language)
            : LocalizedText.requiredTitle(language, required);
        String body = warning
            ? LocalizedText.alertBody(language, required)
            : LocalizedText.requiredBody(language);
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.notify(NOTIFICATION_ID, buildNotification(title, body));
        if (warning && firedTarget != target.getTimeInMillis()) {
            firedTarget = target.getTimeInMillis();
            AlertSignal.show(this, language, required);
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
        String language = language(getSharedPreferences(PREFS, MODE_PRIVATE));
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            LocalizedText.statusChannelName(language),
            NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription(LocalizedText.statusChannelDescription(language));
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.createNotificationChannel(channel);
    }

    private void ensureChannel(SharedPreferences prefs) {
        String language = language(prefs);
        if (language.equals(channelLanguage)) return;
        channelLanguage = language;
        createChannel();
    }

    private String language(SharedPreferences prefs) {
        return LocalizedText.language(prefs.getString("language", Locale.getDefault().getLanguage()));
    }

}
