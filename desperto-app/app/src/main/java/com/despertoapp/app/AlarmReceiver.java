package com.despertoapp.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class AlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (Notifier.ACT_DAILY.equals(a)) {
            Notifier.showDaily(c);
        } else if (Notifier.ACT_LEVEL.equals(a)) {
            Store s = new Store(c);
            if (s.start() > 0) {
                int lvl = Levels.levelFor(System.currentTimeMillis() - s.start());
                if (lvl > s.notifiedLevel()) {
                    s.setNotifiedLevel(lvl);
                    Levels.Level L = Levels.LEVELS[lvl];
                    Notifier.show(c, Notifier.CH_LEVEL, 2, "Novo nível: " + L.icon + " " + L.name, L.desc);
                }
            }
        }
        Notifier.scheduleAll(c);
        CoffeeWidget.updateAll(c);
    }
}
