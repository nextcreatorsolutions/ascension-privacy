package com.despertoapp.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import java.util.Calendar;
import java.util.Random;

/** Local notifications only: a daily reminder and level-up alerts. */
final class Notifier {
    private Notifier() {}

    static final String CH_DAILY = "daily", CH_LEVEL = "level";
    static final String ACT_DAILY = "com.despertoapp.app.DAILY", ACT_LEVEL = "com.despertoapp.app.LEVEL";

    static void createChannels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CH_DAILY, "Lembrete diário", NotificationManager.IMPORTANCE_DEFAULT));
        nm.createNotificationChannel(new NotificationChannel(CH_LEVEL, "Novos níveis", NotificationManager.IMPORTANCE_HIGH));
    }

    static void show(Context c, String channel, int id, String title, String text) {
        createChannels(c);
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, channel) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_notify).setContentTitle(title).setContentText(text)
         .setStyle(new Notification.BigTextStyle().bigText(text))
         .setColor(0xFFE0A96D).setAutoCancel(true).setContentIntent(pi);
        try {
            c.getSystemService(NotificationManager.class).notify(id, b.build());
        } catch (SecurityException ignored) { /* notifications not allowed */ }
    }

    static void showDaily(Context c) {
        String[] r = Levels.REMINDERS;
        show(c, CH_DAILY, 1, "Desperto", r[new Random().nextInt(r.length)]);
    }

    /** Re-arms all alarms from the saved state. Safe to call any time. */
    static void scheduleAll(Context c) {
        Store s = new Store(c);
        AlarmManager am = c.getSystemService(AlarmManager.class);

        PendingIntent daily = pending(c, ACT_DAILY, 10);
        am.cancel(daily);
        if (s.reminderOn()) {
            Calendar cal = Calendar.getInstance();
            cal.set(Calendar.HOUR_OF_DAY, s.remHour());
            cal.set(Calendar.MINUTE, s.remMin());
            cal.set(Calendar.SECOND, 0);
            cal.set(Calendar.MILLISECOND, 0);
            if (cal.getTimeInMillis() <= System.currentTimeMillis()) cal.add(Calendar.DAY_OF_YEAR, 1);
            setAlarm(am, cal.getTimeInMillis(), daily);
        }

        PendingIntent level = pending(c, ACT_LEVEL, 11);
        am.cancel(level);
        long start = s.start();
        if (start > 0) {
            int cur = Levels.levelFor(System.currentTimeMillis() - start);
            if (cur + 1 < Levels.LEVELS.length) setAlarm(am, start + Levels.LEVELS[cur + 1].at, level);
        }
    }

    private static PendingIntent pending(Context c, String action, int code) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(action);
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static void setAlarm(AlarmManager am, long at, PendingIntent pi) {
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        try {
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }
}
