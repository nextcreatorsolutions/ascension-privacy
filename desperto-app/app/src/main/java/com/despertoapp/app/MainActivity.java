package com.despertoapp.app;

import android.app.Activity;
import android.app.AlarmManager;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.DateFormat;
import java.text.NumberFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import java.util.Random;

public class MainActivity extends Activity {

    static final int BG = 0xFF17110E, CARD = 0xFF241A15, LINE = 0xFF3A2A21, TEXT = 0xFFF3E7DC,
            MUTED = 0xFFB09A8A, ACCENT = 0xFFE0A96D, GOLD = 0xFFFFC24B, DANGER = 0xFFE5584F, GOOD = 0xFF7BC67E;

    private Store store;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private FrameLayout content;
    private LinearLayout nav;
    private int tab = 0;

    // Live views on the home tab
    private TextView tTimer, tLevelIcon, tLevelName, tNext, sCups, sMoney, sMg, sBest;
    private RingView ring;
    private int shownLevel = -1;

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (tab == 0) updateHome();
            handler.postDelayed(this, 1000);
        }
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        store = new Store(this);
        Notifier.createChannels(this);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BG);
        content = new FrameLayout(this);
        root.addView(content, new LinearLayout.LayoutParams(-1, 0, 1));
        nav = new LinearLayout(this);
        nav.setBackgroundColor(0xFF1E1612);
        root.addView(nav, new LinearLayout.LayoutParams(-1, dp(64)));
        root.setOnApplyWindowInsetsListener((v, ins) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = ins.getInsets(WindowInsets.Type.systemBars());
                v.setPadding(i.left, i.top, i.right, i.bottom);
            } else {
                v.setPadding(ins.getSystemWindowInsetLeft(), ins.getSystemWindowInsetTop(),
                        ins.getSystemWindowInsetRight(), ins.getSystemWindowInsetBottom());
            }
            return ins;
        });
        setContentView(root);
        buildNav();
        show(0);

        if (!store.tutorialSeen()) showTutorial(true);
    }

    @Override protected void onResume() {
        super.onResume();
        handler.post(tick);
        Notifier.scheduleAll(this);
        if (tab != 0) show(tab);
    }

    @Override protected void onPause() {
        super.onPause();
        handler.removeCallbacks(tick);
        CoffeeWidget.updateAll(this);
    }

    // ---------------------------------------------------------------- navigation

    private void buildNav() {
        String[][] items = {{"☕", "Início"}, {"🏅", "Níveis"}, {"📜", "Histórico"}, {"⚙️", "Ajustes"}};
        nav.removeAllViews();
        for (int i = 0; i < items.length; i++) {
            final int idx = i;
            LinearLayout it = new LinearLayout(this);
            it.setOrientation(LinearLayout.VERTICAL);
            it.setGravity(Gravity.CENTER);
            TextView ic = tv(items[i][0], 20, TEXT, false);
            ic.setGravity(Gravity.CENTER);
            TextView lb = tv(items[i][1], 12, i == tab ? ACCENT : MUTED, i == tab);
            lb.setGravity(Gravity.CENTER);
            it.addView(ic);
            it.addView(lb);
            it.setOnClickListener(v -> show(idx));
            nav.addView(it, new LinearLayout.LayoutParams(0, -1, 1));
        }
    }

    private void show(int t) {
        tab = t;
        buildNav();
        content.removeAllViews();
        ScrollView sv = new ScrollView(this);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(18), dp(12), dp(18), dp(24));
        sv.addView(page);
        content.addView(sv);
        switch (t) {
            case 0: buildHome(page); break;
            case 1: buildLevels(page); break;
            case 2: buildHistory(page); break;
            default: buildSettings(page); break;
        }
    }

    // ---------------------------------------------------------------- home

    private void buildHome(LinearLayout page) {
        shownLevel = -1;
        TextView title = tv("Desperto", 26, GOLD, true);
        page.addView(title);
        page.addView(tv("Livre de café, um dia de cada vez.", 14, MUTED, false));
        space(page, 14);

        if (store.start() == 0) {
            LinearLayout c = card(page);
            c.addView(tv("☕🚫", 48, TEXT, false));
            c.addView(tv("Ainda não começaste a tua jornada.", 17, TEXT, true));
            space(c, 6);
            c.addView(tv("Quando beberes a tua última chávena, carrega em \"Começar agora\". Se já paraste antes, indica quando.", 14, MUTED, false));
            space(c, 14);
            c.addView(button("Começar agora", ACCENT, BG, v -> { store.setStart(System.currentTimeMillis()); Notifier.scheduleAll(this); show(0); }));
            space(c, 8);
            c.addView(button("Já parei antes…", 0, ACCENT, v -> pickStart()));
            return;
        }

        // Ring with level + timer
        FrameLayout ringBox = new FrameLayout(this);
        ring = new RingView(this);
        ringBox.addView(ring, new FrameLayout.LayoutParams(dp(270), dp(270), Gravity.CENTER));
        LinearLayout center = new LinearLayout(this);
        center.setOrientation(LinearLayout.VERTICAL);
        center.setGravity(Gravity.CENTER);
        tLevelIcon = tv("", 44, TEXT, false); tLevelIcon.setGravity(Gravity.CENTER);
        tLevelName = tv("", 16, ACCENT, true); tLevelName.setGravity(Gravity.CENTER);
        tTimer = tv("", 30, TEXT, true); tTimer.setGravity(Gravity.CENTER);
        tTimer.setTypeface(Typeface.create("sans-serif-condensed", Typeface.BOLD));
        TextView sub = tv("sem café", 13, MUTED, false); sub.setGravity(Gravity.CENTER);
        TextView hint = tv("✏️ toca para editar o início", 11, MUTED, false); hint.setGravity(Gravity.CENTER);
        center.addView(tLevelIcon); center.addView(tLevelName); center.addView(tTimer); center.addView(sub); center.addView(hint);
        ringBox.addView(center, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        ringBox.setOnClickListener(v -> pickStart());
        page.addView(ringBox, new LinearLayout.LayoutParams(-1, dp(280)));
        tNext = tv("", 14, MUTED, false);
        tNext.setGravity(Gravity.CENTER);
        page.addView(tNext);
        space(page, 14);

        // Stats
        LinearLayout row1 = row(page), row2 = row(page);
        sCups = stat(row1, "Chávenas evitadas");
        sMoney = stat(row1, "Dinheiro poupado");
        sMg = stat(row2, "Cafeína evitada");
        sBest = stat(row2, "Melhor série");
        space(page, 16);

        page.addView(button("😣  Tenho vontade de café", ACCENT, BG, v -> craving()));
        space(page, 10);
        page.addView(button("Bebi café…", 0, DANGER, v -> confirmRelapse()));
        space(page, 18);

        LinearLayout q = card(page);
        q.addView(tv("💡 Dica do dia", 15, ACCENT, true));
        space(q, 4);
        int day = (int) ((System.currentTimeMillis() / Levels.DAY) % Levels.TIPS.length);
        q.addView(tv(Levels.TIPS[day], 14, TEXT, false));
        updateHome();
    }

    private void updateHome() {
        if (tTimer == null || store.start() == 0) return;
        long now = System.currentTimeMillis();
        long el = Math.max(0, now - store.start());
        int lvl = Levels.levelFor(el);
        Levels.Level L = Levels.LEVELS[lvl];
        if (lvl != shownLevel) {
            tLevelIcon.setText(L.icon);
            tLevelName.setText("Nível " + (lvl + 1) + " · " + L.name);
            if (shownLevel >= 0 && lvl > shownLevel) levelUp(lvl);
            shownLevel = lvl;
        }
        if (lvl > store.notifiedLevel()) store.setNotifiedLevel(lvl); // seen in-app
        tTimer.setText(clock(el));
        if (lvl + 1 < Levels.LEVELS.length) {
            Levels.Level N = Levels.LEVELS[lvl + 1];
            ring.setProgress((float) (el - L.at) / (N.at - L.at));
            tNext.setText("Próximo: " + N.icon + " " + N.name + " em " + human(N.at - el));
        } else {
            ring.setProgress(1);
            tNext.setText("Atingiste o nível máximo. Lendário! 👑");
        }
        double days = el / (double) Levels.DAY;
        double cups = days * store.cupsPerDay();
        sCups.setText(String.format(Locale.getDefault(), "%.1f", cups));
        sMoney.setText(NumberFormat.getCurrencyInstance(new Locale("pt", "PT")).format(cups * store.pricePerCup()));
        double mg = cups * store.mgPerCup();
        sMg.setText(mg >= 1000 ? String.format(Locale.getDefault(), "%.1f g", mg / 1000) : String.format(Locale.getDefault(), "%.0f mg", mg));
        sBest.setText(human(store.bestStreak()));
    }

    private void levelUp(int lvl) {
        Levels.Level L = Levels.LEVELS[lvl];
        new AlertDialog.Builder(this)
                .setTitle(L.icon + "  Novo nível!")
                .setMessage(L.name + "\n\n" + L.desc)
                .setPositiveButton("Continuar", null).show();
    }

    private void craving() {
        String tip = Levels.TIPS[new Random().nextInt(Levels.TIPS.length)];
        new AlertDialog.Builder(this)
                .setTitle("A vontade passa 💪")
                .setMessage(tip + "\n\nAguenta só mais 10 minutos. Já fizeste o mais difícil.")
                .setPositiveButton("Venci a vontade!", (d, w) -> {
                    store.addCraving();
                    Toast.makeText(this, "Boa! Vontades vencidas: " + store.cravingsBeaten(), Toast.LENGTH_SHORT).show();
                })
                .setNegativeButton("Outra dica", (d, w) -> craving())
                .show();
    }

    private void confirmRelapse() {
        new AlertDialog.Builder(this)
                .setTitle("Bebeste café?")
                .setMessage("Não faz mal — cair faz parte. A tua série atual (" + human(System.currentTimeMillis() - store.start())
                        + ") fica guardada no histórico e começa uma nova jornada agora.")
                .setPositiveButton("Recomeçar", (d, w) -> {
                    store.relapse();
                    Notifier.scheduleAll(this);
                    show(0);
                    Toast.makeText(this, "Nova jornada iniciada. Tu consegues! 🌱", Toast.LENGTH_LONG).show();
                })
                .setNegativeButton("Cancelar", null).show();
    }

    // ---------------------------------------------------------------- levels

    private void buildLevels(LinearLayout page) {
        page.addView(tv("Níveis", 26, GOLD, true));
        page.addView(tv("Desbloqueia cada nível ao ficares sem café.", 14, MUTED, false));
        space(page, 12);
        long el = store.start() > 0 ? System.currentTimeMillis() - store.start() : -1;
        for (int i = 0; i < Levels.LEVELS.length; i++) {
            Levels.Level L = Levels.LEVELS[i];
            boolean got = el >= L.at;
            LinearLayout c = card(page);
            c.setOrientation(LinearLayout.HORIZONTAL);
            c.setGravity(Gravity.CENTER_VERTICAL);
            TextView ic = tv(got ? L.icon : "🔒", 30, TEXT, false);
            ic.setAlpha(got ? 1f : 0.5f);
            c.addView(ic, new LinearLayout.LayoutParams(dp(52), -2));
            LinearLayout txt = new LinearLayout(this);
            txt.setOrientation(LinearLayout.VERTICAL);
            txt.addView(tv("Nível " + (i + 1) + " · " + L.name, 16, got ? ACCENT : MUTED, true));
            txt.addView(tv(L.at == 0 ? "Início" : human(L.at), 12, MUTED, false));
            TextView d = tv(L.desc, 13, got ? TEXT : MUTED, false);
            txt.addView(d);
            if (!got && el >= 0) {
                ProgressBar pb = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
                pb.setMax(1000);
                pb.setProgress((int) (1000 * Math.min(1, el / (double) L.at)));
                pb.setProgressTintList(android.content.res.ColorStateList.valueOf(ACCENT));
                txt.addView(pb, new LinearLayout.LayoutParams(-1, dp(10)));
            }
            c.addView(txt, new LinearLayout.LayoutParams(0, -2, 1));
        }
        space(page, 14);
        page.addView(tv("O que esperar", 20, GOLD, true));
        page.addView(tv("Informação geral. Cada pessoa é diferente.", 12, MUTED, false));
        space(page, 8);
        LinearLayout tl = card(page);
        for (String[] t : Levels.TIMELINE) {
            tl.addView(tv(t[0], 14, ACCENT, true));
            tl.addView(tv(t[1], 14, TEXT, false));
            space(tl, 8);
        }
    }

    // ---------------------------------------------------------------- history

    private void buildHistory(LinearLayout page) {
        page.addView(tv("Histórico", 26, GOLD, true));
        space(page, 10);
        LinearLayout r = row(page);
        TextView best = stat(r, "Melhor série");
        best.setText(human(store.bestStreak()));
        TextView cr = stat(r, "Vontades vencidas");
        cr.setText(String.valueOf(store.cravingsBeaten()));
        space(page, 12);

        DateFormat df = DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT);
        if (store.start() > 0) {
            LinearLayout c = card(page);
            c.addView(tv("▶ Jornada atual", 15, GOOD, true));
            c.addView(tv("Desde " + df.format(new Date(store.start())), 13, MUTED, false));
            c.addView(tv(human(System.currentTimeMillis() - store.start()), 16, TEXT, true));
            space(c, 8);
            c.addView(button("✏️  Mudar data de início", 0, ACCENT, v -> pickStart()));
        }
        JSONArray h = store.history();
        if (h.length() == 0) {
            space(page, 8);
            page.addView(tv("Ainda não há jornadas terminadas. Continua assim! 🌱", 14, MUTED, false));
            return;
        }
        for (int i = h.length() - 1; i >= 0; i--) {
            JSONObject o = h.optJSONObject(i);
            if (o == null) continue;
            long s = o.optLong("start"), e = o.optLong("end");
            Levels.Level L = Levels.LEVELS[Math.min(Levels.LEVELS.length - 1, Math.max(0, o.optInt("level")))];
            LinearLayout c = card(page);
            c.addView(tv(L.icon + "  " + human(e - s), 16, TEXT, true));
            c.addView(tv(df.format(new Date(s)) + " → " + df.format(new Date(e)), 12, MUTED, false));
            c.addView(tv("Nível atingido: " + L.name, 13, ACCENT, false));
            final int idx = i;
            space(c, 8);
            LinearLayout acts = row(c);
            TextView ed = button("✏️ Editar", 0, ACCENT, v -> editJourney(idx, s, e));
            TextView del = button("🗑️ Apagar", 0, DANGER, v -> confirmDelete(idx, s, e));
            ed.setPadding(dp(8), dp(9), dp(8), dp(9));
            del.setPadding(dp(8), dp(9), dp(8), dp(9));
            LinearLayout.LayoutParams l1 = new LinearLayout.LayoutParams(0, -2, 1), l2 = new LinearLayout.LayoutParams(0, -2, 1);
            l1.rightMargin = dp(5); l2.leftMargin = dp(5);
            acts.addView(ed, l1);
            acts.addView(del, l2);
        }
        space(page, 10);
        page.addView(button("Apagar histórico", 0, DANGER, v -> new AlertDialog.Builder(this)
                .setTitle("Apagar histórico?")
                .setMessage("As jornadas terminadas serão apagadas. A jornada atual mantém-se.")
                .setPositiveButton("Apagar", (d, w) -> { store.clearHistory(); show(2); })
                .setNegativeButton("Cancelar", null).show()));
    }

    // ---------------------------------------------------------------- settings

    private void buildSettings(LinearLayout page) {
        page.addView(tv("Ajustes", 26, GOLD, true));
        space(page, 10);

        LinearLayout habit = card(page);
        habit.addView(tv("O teu hábito", 16, ACCENT, true));
        space(habit, 4);
        habit.addView(tv(String.format(Locale.getDefault(), "%s chávenas por dia\n%s por chávena\n%d mg de cafeína por chávena",
                trim(store.cupsPerDay()), NumberFormat.getCurrencyInstance(new Locale("pt", "PT")).format(store.pricePerCup()), store.mgPerCup()), 14, TEXT, false));
        space(habit, 10);
        habit.addView(button("Alterar", 0, ACCENT, v -> editHabit()));

        LinearLayout rem = card(page);
        rem.addView(tv("Lembrete diário", 16, ACCENT, true));
        Switch sw = new Switch(this);
        sw.setText("Receber lembrete");
        sw.setTextColor(TEXT);
        sw.setChecked(store.reminderOn());
        sw.setOnCheckedChangeListener((b, on) -> {
            store.setReminder(on, store.remHour(), store.remMin());
            if (on) askNotificationPermission();
            Notifier.scheduleAll(this);
        });
        rem.addView(sw);
        space(rem, 6);
        rem.addView(button(String.format(Locale.getDefault(), "Hora: %02d:%02d", store.remHour(), store.remMin()), 0, ACCENT, v ->
                new TimePickerDialog(this, (tp, hh, mm) -> {
                    store.setReminder(store.reminderOn(), hh, mm);
                    Notifier.scheduleAll(this);
                    show(3);
                }, store.remHour(), store.remMin(), true).show()));
        if (Build.VERSION.SDK_INT >= 31 && !getSystemService(AlarmManager.class).canScheduleExactAlarms()) {
            space(rem, 6);
            rem.addView(tv("Para o lembrete chegar à hora exata, permite \"Alarmes e lembretes\".", 12, MUTED, false));
            rem.addView(button("Permitir alarmes exatos", 0, ACCENT, v -> {
                try {
                    startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                } catch (Exception ignored) {}
            }));
        }

        LinearLayout j = card(page);
        j.addView(tv("Jornada", 16, ACCENT, true));
        space(j, 6);
        j.addView(button("Mudar data de início da jornada", 0, ACCENT, v -> pickStart()));
        space(j, 6);
        j.addView(button("Ver tutorial", 0, ACCENT, v -> showTutorial(false)));

        LinearLayout pr = card(page);
        pr.addView(tv("Privacidade", 16, ACCENT, true));
        pr.addView(tv("Tudo o que registas fica apenas no teu telemóvel. O Desperto não tem contas, anúncios, rastreamento nem acesso à internet.", 13, TEXT, false));
        space(pr, 6);
        pr.addView(tv("O Desperto serve apenas para motivação e não substitui aconselhamento médico.", 12, MUTED, false));

        space(page, 10);
        TextView ver = tv("Desperto 1.0", 12, MUTED, false);
        ver.setGravity(Gravity.CENTER);
        page.addView(ver);
    }

    private void editHabit() {
        LinearLayout f = new LinearLayout(this);
        f.setOrientation(LinearLayout.VERTICAL);
        f.setPadding(dp(20), dp(8), dp(20), 0);
        EditText cups = field(f, "Chávenas por dia", trim(store.cupsPerDay()));
        EditText price = field(f, "Preço por chávena (€)", trim(store.pricePerCup()));
        EditText mg = field(f, "Cafeína por chávena (mg) — expresso ≈ 80", String.valueOf(store.mgPerCup()));
        new AlertDialog.Builder(this).setTitle("O teu hábito").setView(f)
                .setPositiveButton("Guardar", (d, w) -> {
                    try {
                        float c = Float.parseFloat(cups.getText().toString().replace(',', '.'));
                        float p = Float.parseFloat(price.getText().toString().replace(',', '.'));
                        int m = Integer.parseInt(mg.getText().toString().trim());
                        if (c < 0 || p < 0 || m < 0) throw new NumberFormatException();
                        store.setHabit(c, p, m);
                    } catch (NumberFormatException e) {
                        Toast.makeText(this, "Valores inválidos", Toast.LENGTH_SHORT).show();
                    }
                    show(3);
                })
                .setNegativeButton("Cancelar", null).show();
    }

    interface TimeCallback { void onPicked(long t); }

    /** Date picker then time picker; the result is never in the future. */
    private void pickDateTime(long initial, String title, long minDate, TimeCallback cb) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(initial);
        DatePickerDialog dp = new DatePickerDialog(this, (v, y, m, d) -> {
            cal.set(y, m, d);
            new TimePickerDialog(this, (tp, hh, mm) -> {
                cal.set(Calendar.HOUR_OF_DAY, hh);
                cal.set(Calendar.MINUTE, mm);
                cal.set(Calendar.SECOND, 0);
                cal.set(Calendar.MILLISECOND, 0);
                cb.onPicked(Math.min(cal.getTimeInMillis(), System.currentTimeMillis()));
            }, cal.get(Calendar.HOUR_OF_DAY), cal.get(Calendar.MINUTE), true).show();
        }, cal.get(Calendar.YEAR), cal.get(Calendar.MONTH), cal.get(Calendar.DAY_OF_MONTH));
        dp.getDatePicker().setMaxDate(System.currentTimeMillis());
        if (minDate > 0) dp.getDatePicker().setMinDate(minDate);
        dp.setTitle(title);
        dp.show();
    }

    private static DateFormat fmt() { return DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT); }

    private void pickStart() { pickStart(store.start() > 0 ? store.start() : System.currentTimeMillis()); }

    /**
     * Changes the start of the current journey. If it would overlap the previous journey, asks first;
     * on OK the previous journey is made to end 1 minute before the new start.
     */
    private void pickStart(long initial) {
        pickDateTime(initial, "Quando bebeste o último café?", 0, t -> {
            java.util.List<Integer> hit = store.endingAfter(t);
            if (hit.isEmpty()) { applyStart(t); return; }
            JSONArray h = store.history();
            int prev = hit.get(hit.size() - 1); // history is sorted, so this is the latest journey
            JSONObject o = h.optJSONObject(prev);
            long ps = o.optLong("start"), pe = o.optLong("end"), newEnd = t - 60_000;
            if (hit.size() > 1 || newEnd <= ps) {
                new AlertDialog.Builder(this)
                        .setTitle("Sobrepõe outras jornadas")
                        .setMessage("Com início em " + fmt().format(new Date(t)) + ", a jornada atual cobriria "
                                + (hit.size() > 1 ? hit.size() + " jornadas anteriores" : "toda a jornada anterior")
                                + ". Escolhe outra data, ou apaga primeiro essas jornadas no Histórico.")
                        .setPositiveButton("Editar", (d, w) -> pickStart(t))
                        .setNegativeButton("Cancelar", null).show();
                return;
            }
            new AlertDialog.Builder(this)
                    .setTitle("Interseta a jornada anterior")
                    .setMessage("A jornada anterior foi de " + fmt().format(new Date(ps)) + " a " + fmt().format(new Date(pe)) + ".\n\n"
                            + "Se carregares em OK, o fim dela passa para " + fmt().format(new Date(newEnd))
                            + " (1 minuto antes do novo início).")
                    .setPositiveButton("OK", (d, w) -> {
                        store.updateJourney(prev, ps, newEnd);
                        applyStart(t);
                    })
                    .setNegativeButton("Editar", (d, w) -> pickStart(t))
                    .show();
        });
    }

    private void applyStart(long t) {
        store.setStart(t);
        Notifier.scheduleAll(this);
        show(tab);
        Toast.makeText(this, "Início da jornada: " + fmt().format(new Date(t)), Toast.LENGTH_SHORT).show();
    }

    private void editJourney(int idx, long s, long e) {
        String[] opts = {"Mudar início (" + fmt().format(new Date(s)) + ")", "Mudar fim (" + fmt().format(new Date(e)) + ")"};
        new AlertDialog.Builder(this)
                .setTitle("Editar jornada de " + human(e - s))
                .setItems(opts, (d, which) -> {
                    if (which == 0) editStart(idx, s, e, s);
                    else editEnd(idx, s, e, e);
                })
                .setNegativeButton("Fechar", null).show();
    }

    private void editStart(int idx, long s, long e, long initial) {
        pickDateTime(initial, "Início da jornada", 0, t -> {
            if (t >= e) { invalid("O início tem de ser antes do fim.", () -> editStart(idx, s, e, t)); return; }
            int o = store.overlap(t, e, idx);
            if (o != Store.NONE) { invalid(overlapMsg(o), () -> editStart(idx, s, e, t)); return; }
            store.updateJourney(idx, t, e);
            show(2);
        });
    }

    private void editEnd(int idx, long s, long e, long initial) {
        pickDateTime(initial, "Fim da jornada", s, t -> {
            if (t <= s) { invalid("O fim tem de ser depois do início.", () -> editEnd(idx, s, e, t)); return; }
            int o = store.overlap(s, t, idx);
            if (o != Store.NONE) { invalid(overlapMsg(o), () -> editEnd(idx, s, e, t)); return; }
            store.updateJourney(idx, s, t);
            show(2);
        });
    }

    private String overlapMsg(int o) {
        if (o == Store.CURRENT)
            return "As horas sobrepõem-se à jornada atual, que começou a " + fmt().format(new Date(store.start())) + ".";
        JSONObject j = store.history().optJSONObject(o);
        return "As horas sobrepõem-se à jornada de " + fmt().format(new Date(j.optLong("start")))
                + " a " + fmt().format(new Date(j.optLong("end"))) + ". As jornadas não se podem sobrepor.";
    }

    private void confirmDelete(int idx, long s, long e) {
        new AlertDialog.Builder(this)
                .setTitle("Apagar esta jornada?")
                .setMessage(human(e - s) + "\n" + fmt().format(new Date(s)) + " → " + fmt().format(new Date(e)))
                .setPositiveButton("Apagar", (d, w) -> { store.deleteJourney(idx); show(2); })
                .setNegativeButton("Cancelar", null).show();
    }

    private void invalid(String msg, Runnable retry) {
        new AlertDialog.Builder(this).setTitle("Data inválida").setMessage(msg)
                .setPositiveButton("Editar", (d, w) -> retry.run())
                .setNegativeButton("Cancelar", null).show();
    }

    // ---------------------------------------------------------------- tutorial & permissions

    private void showTutorial(boolean first) {
        String[][] pages = {
            {"☕🚫 Bem-vindo ao Desperto", "Vamos ajudar-te a deixar o café, um dia de cada vez.\n\nO contador mostra há quanto tempo não bebes café."},
            {"🏅 Sobe de nível", "Cada etapa desbloqueia um novo nível: do Grão Verde até Iluminado (1 ano).\n\nVê também quantas chávenas, dinheiro e cafeína já evitaste."},
            {"😣 Tens vontade?", "Carrega em \"Tenho vontade de café\" para receberes uma dica rápida. Cada vontade vencida fica registada."},
            {"🌱 Caíste?", "Não faz mal. Carrega em \"Bebi café\" — a tua série fica no histórico e recomeças logo.\n\nTudo fica guardado só no teu telemóvel."},
        };
        tutorialPage(pages, 0, first);
    }

    private void tutorialPage(String[][] pages, int i, boolean first) {
        boolean last = i == pages.length - 1;
        AlertDialog.Builder b = new AlertDialog.Builder(this)
                .setTitle(pages[i][0]).setMessage(pages[i][1]).setCancelable(false)
                .setPositiveButton(last ? "Começar" : "Seguinte", (d, w) -> {
                    if (!last) { tutorialPage(pages, i + 1, first); return; }
                    store.setTutorialSeen();
                    if (first) askNotificationPermission();
                });
        if (i > 0) b.setNegativeButton("Anterior", (d, w) -> tutorialPage(pages, i - 1, first));
        b.show();
    }

    private void askNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
        }
    }

    // ---------------------------------------------------------------- formatting

    static String clock(long ms) {
        long s = ms / 1000, d = s / 86400, h = (s % 86400) / 3600, m = (s % 3600) / 60, sec = s % 60;
        String hms = String.format(Locale.getDefault(), "%02d:%02d:%02d", h, m, sec);
        return d > 0 ? d + (d == 1 ? " dia\n" : " dias\n") + hms : hms;
    }

    static String human(long ms) {
        long m = (Math.max(0, ms) + 30000) / 60000, d = m / 1440, h = (m % 1440) / 60, mi = m % 60;
        if (d > 0) return d + "d " + h + "h";
        if (h > 0) return h + "h " + mi + "m";
        return mi + "m";
    }

    static String trim(float f) {
        return f == (long) f ? String.valueOf((long) f) : String.format(Locale.getDefault(), "%.2f", f);
    }

    // ---------------------------------------------------------------- view helpers

    private int dp(float v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    private TextView tv(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private void space(LinearLayout l, int h) { l.addView(new View(this), new LinearLayout.LayoutParams(1, dp(h))); }

    private GradientDrawable round(int fill, int stroke) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill);
        g.setCornerRadius(dp(14));
        if (stroke != 0) g.setStroke(dp(1), stroke);
        return g;
    }

    private LinearLayout card(LinearLayout parent) {
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setPadding(dp(16), dp(14), dp(16), dp(14));
        c.setBackground(round(CARD, LINE));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.bottomMargin = dp(10);
        parent.addView(c, lp);
        return c;
    }

    private LinearLayout row(LinearLayout parent) {
        LinearLayout r = new LinearLayout(this);
        r.setOrientation(LinearLayout.HORIZONTAL);
        parent.addView(r, new LinearLayout.LayoutParams(-1, -2));
        return r;
    }

    private TextView stat(LinearLayout row, String label) {
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setPadding(dp(14), dp(12), dp(14), dp(12));
        c.setBackground(round(CARD, LINE));
        TextView v = tv("–", 20, TEXT, true);
        c.addView(v);
        c.addView(tv(label, 12, MUTED, false));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -2, 1);
        lp.setMargins(row.getChildCount() == 0 ? 0 : dp(5), 0, row.getChildCount() == 0 ? dp(5) : 0, dp(10));
        row.addView(c, lp);
        return v;
    }

    /** fill == 0 means an outlined button. */
    private TextView button(String label, int fill, int color, View.OnClickListener click) {
        TextView b = tv(label, 16, color, true);
        b.setGravity(Gravity.CENTER);
        b.setPadding(dp(12), dp(14), dp(12), dp(14));
        b.setBackground(fill != 0 ? round(fill, 0) : round(Color.TRANSPARENT, color));
        b.setOnClickListener(click);
        b.setLayoutParams(new LinearLayout.LayoutParams(-1, ViewGroup.LayoutParams.WRAP_CONTENT));
        return b;
    }

    private EditText field(LinearLayout f, String label, String value) {
        f.addView(tv(label, 13, MUTED, false));
        EditText e = new EditText(this);
        e.setText(value);
        e.setTextColor(TEXT);
        e.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        f.addView(e);
        return e;
    }
}
