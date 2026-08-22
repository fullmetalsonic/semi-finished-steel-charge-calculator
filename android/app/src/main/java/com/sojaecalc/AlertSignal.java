package com.sojaecalc;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

final class AlertSignal {
    static final int NOTIFICATION_ID = 1002;
    private static final String CHANNEL_ID = "sojae_calc_alert_v1";

    private AlertSignal() { }

    static void ensureChannel(Context context, boolean english) {
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            english ? "Material check alert" : "소재 잔량 확인 알림",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription(english ? "Popup alert when the configured material threshold is reached." : "설정한 소재 본수 기준에 도달하면 표시되는 팝업 알림입니다.");
        channel.setSound(null, null);
        channel.setVibrationPattern(AlertVibration.createPattern());
        channel.enableVibration(true);
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager != null) manager.createNotificationChannel(channel);
    }

    static void show(Context context, boolean english, int required) {
        ensureChannel(context, english);
        Intent openAppIntent = new Intent(context, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openApp = PendingIntent.getActivity(
            context,
            0,
            openAppIntent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );
        String title = english ? "Final material check required" : "잔량 최종 확인 필요";
        String body = english
            ? "About " + required + " charges remain until the target finish time."
            : "목표 종료까지 약 " + required + "본 남았습니다.";
        Notification notification = new Notification.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_sojae)
            .setContentTitle(title)
            .setContentText(body)
            .setContentIntent(openApp)
            .setAutoCancel(true)
            .setCategory(Notification.CATEGORY_ALARM)
            .setPriority(Notification.PRIORITY_HIGH)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .build();
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager != null) manager.notify(NOTIFICATION_ID, notification);
    }

    static void cancel(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager != null) manager.cancel(NOTIFICATION_ID);
    }
}
