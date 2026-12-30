package com.despertoapp.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** All app data lives here, only on the device (SharedPreferences). */
final class Store {
    final SharedPreferences p;
    private final Context ctx;

    Store(Context c) {
        ctx = c.getApplicationContext();
        p = c.getSharedPreferences("desperto", Context.MODE_PRIVATE);
    }

    long start() { return p.getLong("start", 0); }
    void setStart(long t) {
        p.edit().putLong("start", t).putInt("notifiedLevel", Levels.levelFor(Math.max(0, System.currentTimeMillis() - t))).commit();
        CoffeeWidget.updateAll(ctx);
    }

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
            saveHistory(h);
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
        saveHistory(h);
    }

    void deleteJourney(int index) {
        JSONArray h = history(), out = new JSONArray();
        for (int i = 0; i < h.length(); i++) if (i != index) out.put(h.opt(i));
        saveHistory(out);
    }

    static final int CURRENT = -2, NONE = -1;

    /**
     * Which journey the interval [s, e] overlaps, ignoring history entry {@code exclude}:
     * a history index, CURRENT for the running journey, or NONE. Touching ends do not overlap.
     */
    int overlap(long s, long e, int exclude) {
        JSONArray h = history();
        for (int i = 0; i < h.length(); i++) {
            if (i == exclude) continue;
            JSONObject o = h.optJSONObject(i);
            if (o != null && s < o.optLong("end") && e > o.optLong("start")) return i;
        }
        long cur = start();
        if (cur > 0 && e > cur) return CURRENT;
        return NONE;
    }

    /** History entries that end after {@code t}, i.e. that a current journey starting at t would overlap. */
    java.util.List<Integer> endingAfter(long t) {
        java.util.List<Integer> out = new java.util.ArrayList<>();
        JSONArray h = history();
        for (int i = 0; i < h.length(); i++) {
            JSONObject o = h.optJSONObject(i);
            if (o != null && o.optLong("end") > t) out.add(i);
        }
        return out;
    }

    private void saveHistory(JSONArray h) {
        java.util.List<JSONObject> l = new java.util.ArrayList<>();
        for (int i = 0; i < h.length(); i++) { JSONObject o = h.optJSONObject(i); if (o != null) l.add(o); }
        java.util.Collections.sort(l, (a, b) -> Long.compare(a.optLong("start"), b.optLong("start")));
        JSONArray out = new JSONArray();
        for (JSONObject o : l) out.put(o);
        p.edit().putString("history", out.toString()).commit();
    }
}
