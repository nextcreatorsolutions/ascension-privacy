package com.despertoapp.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** All app data lives here, only on the device (SharedPreferences). */
final class Store {
    final SharedPreferences p;

    Store(Context c) { p = c.getSharedPreferences("desperto", Context.MODE_PRIVATE); }

    long start() { return p.getLong("start", 0); }
    void setStart(long t) { p.edit().putLong("start", t).putInt("notifiedLevel", Levels.levelFor(Math.max(0, System.currentTimeMillis() - t))).apply(); }

    float cupsPerDay() { return p.getFloat("cups", 3f); }
    float pricePerCup() { return p.getFloat("price", 0.80f); }
    int mgPerCup() { return p.getInt("mg", 80); }
    void setHabit(float cups, float price, int mg) {
        p.edit().putFloat("cups", cups).putFloat("price", price).putInt("mg", mg).apply();
    }

    boolean reminderOn() { return p.getBoolean("remOn", true); }
    int remHour() { return p.getInt("remH", 9); }
    int remMin() { return p.getInt("remM", 0); }
    void setReminder(boolean on, int h, int m) {
        p.edit().putBoolean("remOn", on).putInt("remH", h).putInt("remM", m).apply();
    }

    boolean tutorialSeen() { return p.getBoolean("tutorial", false); }
    void setTutorialSeen() { p.edit().putBoolean("tutorial", true).apply(); }

    int notifiedLevel() { return p.getInt("notifiedLevel", 0); }
    void setNotifiedLevel(int l) { p.edit().putInt("notifiedLevel", l).apply(); }

    int cravingsBeaten() { return p.getInt("cravings", 0); }
    void addCraving() { p.edit().putInt("cravings", cravingsBeaten() + 1).apply(); }

    JSONArray history() {
        try { return new JSONArray(p.getString("history", "[]")); }
        catch (JSONException e) { return new JSONArray(); }
    }

    /** Ends the current journey (a coffee was drunk) and starts a new one now. */
    void relapse() {
        long s = start(), now = System.currentTimeMillis();
        if (s > 0) {
            JSONArray h = history();
            try {
                JSONObject o = new JSONObject();
                o.put("start", s).put("end", now).put("level", Levels.levelFor(now - s));
                h.put(o);
            } catch (JSONException ignored) {}
            p.edit().putString("history", h.toString()).apply();
        }
        setStart(now);
    }

    long bestStreak() {
        long best = start() > 0 ? System.currentTimeMillis() - start() : 0;
        JSONArray h = history();
        for (int i = 0; i < h.length(); i++) {
            JSONObject o = h.optJSONObject(i);
            if (o != null) best = Math.max(best, o.optLong("end") - o.optLong("start"));
        }
        return best;
    }

    void clearHistory() { p.edit().putString("history", "[]").apply(); }

    /** Changes the start/end of a finished journey; the level reached is recalculated. */
    void updateJourney(int index, long start, long end) {
        JSONArray h = history();
        JSONObject o = h.optJSONObject(index);
        if (o == null) return;
        try {
            o.put("start", start).put("end", end).put("level", Levels.levelFor(Math.max(0, end - start)));
        } catch (JSONException ignored) {}
        p.edit().putString("history", h.toString()).apply();
    }

    void deleteJourney(int index) {
        JSONArray h = history(), out = new JSONArray();
        for (int i = 0; i < h.length(); i++) if (i != index) out.put(h.opt(i));
        p.edit().putString("history", out.toString()).apply();
    }
}
