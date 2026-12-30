package app.tmanina.reader.test;

import android.app.PendingIntent;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import static app.tmanina.reader.test.WidgetBoard.*;

final class WidgetCard {
    private static final String[] LABELS = {"الأذكار","المصحف","المكتبة","الإذاعة","التسبيح","التقويم","القبلة","المواقيت"};
    private static final int[] TARGETS = {4,5,6,7,8,9,10,0};
    private static final int[] SYMBOLS = {R.drawable.widget_symbol_0, R.drawable.widget_symbol_1,
        R.drawable.widget_symbol_2, R.drawable.widget_symbol_3, R.drawable.widget_symbol_4,
        R.drawable.widget_symbol_5, R.drawable.widget_symbol_6, R.drawable.widget_symbol_7};
    private final Context c;
    private final SharedPreferences p;
    private final int kind, accent, text, active, ink;
    private RemoteViews card;

    WidgetCard(Context c, int kind) {
        this.c = c;
        this.kind = kind;
        p = prefs(c);
        int mode = p.getInt("color" + kind, 0);
        boolean dark = mode == 0 ? p.getBoolean("dark", false) : mode == 2;
        accent = dark ? 0xffe3c990 : 0xff345f89;
        text = dark ? 0xfff7f6f3 : 0xff233549;
        ink = dark ? 0xff251c0f : 0xffffffff;
        active = dark ? R.drawable.widget_gold : R.drawable.widget_blue;
    }

    private void highlight(RemoteViews v, int id) {
        v.setInt(id, "setBackgroundResource", active);
    }

    private void tick(RemoteViews v, int id, long at) {
        if (at <= 0 || Build.VERSION.SDK_INT < 24) return;
        v.setViewVisibility(id, View.VISIBLE);
        v.setTextColor(id, ink);
        v.setChronometerCountDown(id, true);
        v.setChronometer(id, SystemClock.elapsedRealtime() + at - System.currentTimeMillis(), null, true);
    }

    private RemoteViews tile(String label, boolean selected, PendingIntent intent) {
        RemoteViews t = new RemoteViews(c.getPackageName(), R.layout.widget_tile);
        if (selected) highlight(t, R.id.tile);
        t.setTextViewText(R.id.label, label);
        t.setTextColor(R.id.label, selected ? ink : text);
        t.setOnClickPendingIntent(R.id.tile, intent);
        return t;
    }

    private void button(String label, boolean selected, PendingIntent intent) {
        card.addView(R.id.actions, tile(label, selected, intent));
    }

    private void shortcuts(boolean strip) {
        String keys = p.getString("shortcuts" + kind, strip ? "0123" : "01234");
        for (int i = 0; i < keys.length(); i++) {
            int k = keys.charAt(i) - '0';
            RemoteViews t = tile(LABELS[k], false, open(c, TARGETS[k]));
            t.setViewVisibility(R.id.symbol, View.VISIBLE);
            t.setImageViewResource(R.id.symbol, SYMBOLS[k]);
            t.setInt(R.id.symbol, "setColorFilter", accent);
            card.addView(R.id.actions, t);
        }
    }

    private void timetable(int height) {
        Next n = new Next(p);
        if (kind == 3) {
            card.setViewVisibility(R.id.header, View.GONE);
            card.setViewVisibility(R.id.hero, View.GONE);
            int inset = Math.round(3 * c.getResources().getDisplayMetrics().density);
            card.setViewPadding(R.id.card, inset, inset, inset, inset);
            shortcuts(true);
            RemoteViews t = tile(n.at == 0 ? "المواقيت" : n.name, true, open(c, 0));
            tick(t, R.id.tick, n.at);
            card.addView(R.id.actions, t);
            return;
        }
        boolean full = height == 0 || height >= 180;
        card.setViewVisibility(R.id.actions, View.VISIBLE);
        card.setViewVisibility(R.id.prayers, View.GONE);
        card.setViewVisibility(R.id.remaining, View.GONE);
        card.setViewVisibility(R.id.city, height == 0 || height >= 203 ? View.VISIBLE : View.GONE);
        card.setTextViewText(R.id.city, p.getString("city", ""));
        card.setTextColor(R.id.city, accent);
        card.setTextViewText(R.id.heading, n.date);
        card.setOnClickPendingIntent(R.id.heading, open(c, 9));
        card.setViewVisibility(R.id.clock, View.VISIBLE);
        card.setString(R.id.clock, "setTimeZone", n.zone.getID());
        card.setTextColor(R.id.clock, text);
        card.setTextViewText(R.id.detail, n.at == 0 ? "افتح المواقيت للتحديث" :
            n.name + (n.at >= n.midnight ? " غدًا" : "") + "  ·  " + n.time);
        highlight(card, R.id.hero);
        card.setTextColor(R.id.detail, ink);
        tick(card, R.id.remaining, n.at);
        if (height > 0 && height < 142) {
            card.setViewVisibility(R.id.actions, View.GONE);
            return;
        }
        if (full) {
            card.setViewVisibility(R.id.prayers, View.VISIBLE);
            for (int i = 0; i < 5; i++) {
                boolean selected = n.index == i && n.at < n.midnight;
                RemoteViews t = tile(ReminderReceiver.NAMES[i], selected, open(c, 0));
                t.setViewVisibility(R.id.value, View.VISIBLE);
                t.setTextViewText(R.id.value, n.clocks[i]);
                t.setTextColor(R.id.value, selected ? ink : accent);
                card.addView(R.id.prayers, t);
            }
        }
        shortcuts(false);
    }

    private void adhkar() {
        WidgetActions.Reading r = new WidgetActions.Reading(p);
        boolean morning = r.slot.equals("morning");
        card.setTextViewText(R.id.heading, (morning ? "أذكار الصباح" : "أذكار المساء") +
            (r.size == 0 ? "" : "  ·  " + (r.index + 1) + "/" + r.size));
        card.setOnClickPendingIntent(R.id.heading, open(c, morning ? 1 : 2));
        card.setTextViewText(R.id.extra, morning ? "المساء ←" : "الصباح ←");
        card.setOnClickPendingIntent(R.id.extra, action(c, morning ? "evening" : "morning"));
        if (r.size == 0) {
            card.setTextViewText(R.id.detail, "افتح طمأنينة لتجهيز الأذكار");
            return;
        }
        card.setTextViewTextSize(R.id.detail, TypedValue.COMPLEX_UNIT_SP, 14);
        card.setTextViewText(R.id.detail, r.text.substring(r.offset, r.end));
        boolean more = r.end < r.text.length();
        card.setOnClickPendingIntent(R.id.detail, action(c, "part"));
        button("السابق", false, action(c, "previous"));
        button(more ? "تابع الذكر" : r.count >= r.repeat ? "تم ✓" : r.count + " / " + r.repeat,
            true, action(c, more ? "part" : "repeat"));
        button("التالي", false, action(c, "next"));
    }

    RemoteViews render(int height) {
        card = new RemoteViews(c.getPackageName(), R.layout.widget_card);
        card.setInt(R.id.card, "setBackgroundResource", BACKGROUNDS[active == R.drawable.widget_gold ? 1 : 0][p.getInt("shape" + kind, 0)]);
        card.setTextColor(R.id.heading, accent);
        card.setTextColor(R.id.extra, accent);
        card.setTextColor(R.id.detail, text);
        card.removeAllViews(R.id.actions);
        card.removeAllViews(R.id.prayers);
        card.setOnClickPendingIntent(R.id.card, open(c, new int[]{0,4,3,0,8,7}[kind]));
        switch (kind) {
            case 0: case 3: timetable(height); break;
            case 1: adhkar(); break;
            case 2:
                int pages = p.getInt("pages", 0);
                card.setTextViewText(R.id.heading, "ختمتي  ·  " + pages * 100 / 604 + "٪");
                card.setTextViewText(R.id.extra, pages + " / 604");
                card.setTextViewText(R.id.detail, pages == 604 ? "أتممت الختمة" : p.getString("reading", "تابع القراءة"));
                card.setViewVisibility(R.id.progress, View.VISIBLE);
                card.setProgressBar(R.id.progress, 604, pages, false);
                if (Build.VERSION.SDK_INT >= 31) card.setColorStateList(R.id.progress,"setProgressTintList",android.content.res.ColorStateList.valueOf(accent));
                button("متابعة القراءة", true, open(c, 11));
                button("خطة الختمة", false, open(c, 3));
                break;
            case 4:
                int count = p.getInt("counter", 0);
                card.setTextViewText(R.id.heading, "المسبحة");
                card.setTextViewText(R.id.extra, "الدورة " + (count / 33 + 1));
                card.setTextViewText(R.id.detail, "سبحان الله  ·  " + count);
                card.setOnClickPendingIntent(R.id.detail, action(c,"countUp"));
                card.setViewVisibility(R.id.progress, View.VISIBLE);
                card.setProgressBar(R.id.progress, 33, count % 33, false);
                button("تراجع", false, action(c,"countBack"));
                button("تسبيح +", true, action(c,"countUp"));
                long left = p.getLong("confirm",0) - SystemClock.elapsedRealtime();
                button(left > 0 && left <= 4000 ? "تأكيد؟" : "تصفير", false, action(c,"countReset"));
                break;
            case 5:
                card.setTextViewText(R.id.heading, "إذاعة طمأنينة");
                card.setTextViewText(R.id.extra, WidgetRadio.status());
                card.setTextViewText(R.id.detail, WidgetRadio.name(p));
                button("السابقة", false, action(c,"radioPrev"));
                button(WidgetRadio.playing() ? "إيقاف" : "تشغيل", true, action(c,"radioPlay"));
                button("التالية", false, action(c,"radioNext"));
                break;
        }
        return card;
    }
}
