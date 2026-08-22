package com.sojaecalc;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;

final class AlertVibration {
    private static final long ALERT_DURATION_MS = 30_000L;
    private static final long PULSE_ON_MS = 350L;
    private static final long PULSE_OFF_MS = 650L;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable stopTask = this::cancel;
    private Vibrator vibrator;

    void start(Context context) {
        cancel();
        vibrator = context.getSystemService(Vibrator.class);
        if (vibrator == null || !vibrator.hasVibrator()) return;

        vibrator.vibrate(VibrationEffect.createWaveform(createPattern(), -1));
        handler.postDelayed(stopTask, ALERT_DURATION_MS);
    }

    void cancel() {
        handler.removeCallbacks(stopTask);
        if (vibrator != null) vibrator.cancel();
    }

    static long[] createPattern() {
        int pulseCount = (int) (ALERT_DURATION_MS / (PULSE_ON_MS + PULSE_OFF_MS));
        long[] pattern = new long[pulseCount * 2 + 1];
        pattern[0] = 0L;
        for (int index = 0; index < pulseCount; index += 1) {
            pattern[index * 2 + 1] = PULSE_ON_MS;
            pattern[index * 2 + 2] = PULSE_OFF_MS;
        }
        return pattern;
    }
}
