package com.despertoapp.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/** Home-screen widget: days without coffee and the current level. */
public class CoffeeWidget extends AppWidgetProvider {

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, views(c));
    }

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, CoffeeWidget.class));
        if (ids.length > 0) m.updateAppWidget(ids, views(c));
    }

    private static RemoteViews views(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        long start = new Store(c).start();
        if (start == 0) {
            v.setTextViewText(R.id.w_icon, "☕");
            v.setTextViewText(R.id.w_value, "–");
            v.setTextViewText(R.id.w_unit, "sem café");
            v.setTextViewText(R.id.w_level, "Toca para começar");
        } else {
            long el = Math.max(0, System.currentTimeMillis() - start);
            long days = el / Levels.DAY, hours = (el % Levels.DAY) / Levels.HOUR;
            Levels.Level L = Levels.LEVELS[Levels.levelFor(el)];
            v.setTextViewText(R.id.w_icon, L.icon);
            if (days > 0) {
                v.setTextViewText(R.id.w_value, String.valueOf(days));
                v.setTextViewText(R.id.w_unit, (days == 1 ? "dia" : "dias") + (hours > 0 ? " " + hours + "h" : "") + " sem café");
            } else {
                v.setTextViewText(R.id.w_value, hours + "h");
                v.setTextViewText(R.id.w_unit, "sem café");
            }
            v.setTextViewText(R.id.w_level, L.name);
        }
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(c, 1, open,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return v;
    }
}
