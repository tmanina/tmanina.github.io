package app.tmanina.reader.test;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.os.Build;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.*;

public final class WidgetBoard extends BroadcastReceiver {
    private static final String CHANNEL = "upcoming_prayer";
    private static final int ID = 2205;
    private static final Class<?>[] TYPES = {Prayer.class, Adhkar.class, Khatma.class, Quick.class, Counter.class, Radio.class};
    static final int[][] BACKGROUNDS = {
        {R.drawable.widget_light, R.drawable.widget_light_square},
        {R.drawable.widget_dark, R.drawable.widget_dark_square}
    };

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("widget_board", 0); }
    static ComponentName component(Context c, int kind) { return new ComponentName(c, TYPES[kind]); }

    static final class Next {
        long at;
        long midnight;
        int index = -1;
        String[] clocks = {"—","—","—","—","—"};
        final TimeZone zone;
        String date;
        String name = "", time = "";
        Next(SharedPreferences p) {
            long now = System.currentTimeMillis();
            zone = TimeZone.getTimeZone(p.getString("zone", "Africa/Cairo"));
            Calendar day = Calendar.getInstance(zone);
            day.setTimeInMillis(now);
            day.set(Calendar.HOUR_OF_DAY, 0);
            day.set(Calendar.MINUTE, 0);
            day.set(Calendar.SECOND, 0);
            day.set(Calendar.MILLISECOND, 0);
            long start = day.getTimeInMillis();
            day.add(Calendar.DAY_OF_MONTH, 1);
            midnight = day.getTimeInMillis();
            SimpleDateFormat format = new SimpleDateFormat("EEE d MMM", new Locale("ar"));
            format.setTimeZone(zone);
            date = format.format(new Date(now));
            if (Build.VERSION.SDK_INT >= 24) {
                android.icu.text.SimpleDateFormat hijri = new android.icu.text.SimpleDateFormat("d MMMM y",
                    new android.icu.util.ULocale("ar@calendar=islamic-umalqura"));
                hijri.setTimeZone(android.icu.util.TimeZone.getTimeZone(zone.getID()));
                date += " · " + hijri.format(new Date(now));
            }
            SimpleDateFormat digital = new SimpleDateFormat("HH:mm", Locale.US);
            digital.setTimeZone(zone);
            try {
                JSONArray entries = new JSONArray(p.getString("times", "[]"));
                for (int i = 0; i < entries.length(); i++) {
                    long value = entries.getLong(i);
                    long instant = value / 10 * 60000L;
                    int prayer = (int)(value % 10);
                    if (instant >= start && instant < midnight) clocks[prayer] = digital.format(new Date(instant));
                    if (at > 0 && instant >= midnight) break;
                    if (instant <= now || at > 0) continue;
                    index = prayer;
                    at = instant;
                    name = ReminderReceiver.NAMES[(int)(value % 10)];
                    SimpleDateFormat clock = new SimpleDateFormat("hh:mm a", new Locale("ar"));
                    clock.setTimeZone(TimeZone.getTimeZone(p.getString("zone", "Africa/Cairo")));
                    time = clock.format(new Date(at));
                }
            } catch (JSONException ignored) { /* Schedule is rebuilt on app resume. */ }
        }
    }

    static PendingIntent open(Context c, int target) {
        Intent intent = new Intent(c, MainActivity.class).putExtra("widgetTarget", target)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, ID + target, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static boolean allowed(Context c) {
        if (!NotificationManagerCompat.from(c).areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationChannel channel = c.getSystemService(NotificationManager.class).getNotificationChannel(CHANNEL);
        return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    @Override public void onReceive(Context c, Intent intent) {
        String action = intent.getAction();
        if (action == null) refresh(c);
        else if (action.startsWith("radio")) WidgetRadio.control(c, action, goAsync());
        else WidgetActions.perform(c, action);
    }

    static PendingIntent action(Context c, String name) {
        return PendingIntent.getBroadcast(c, ID, new Intent(c, WidgetBoard.class).setAction(name), PendingIntent.FLAG_IMMUTABLE);
    }

    private static RemoteViews prayerNotice(Context c, Next next, String city, boolean expanded) {
        RemoteViews view = new RemoteViews(c.getPackageName(),
            expanded ? R.layout.prayer_notice_expanded : R.layout.prayer_notice);
        boolean tomorrow = next.at >= next.midnight;
        view.setTextViewText(R.id.upcoming, next.name + (tomorrow ? " غدًا" : "") + "  ·  " + next.time);
        view.setTextViewText(R.id.place, city.isEmpty() ? "الصلاة القادمة" : city);
        if (Build.VERSION.SDK_INT >= 24) {
            view.setChronometerCountDown(R.id.countdown, true);
            view.setChronometer(R.id.countdown, android.os.SystemClock.elapsedRealtime()
                + next.at - System.currentTimeMillis(), null, true);
        } else {
            view.setViewVisibility(R.id.remaining, android.view.View.GONE);
        }
        if (!expanded) return view;

        view.setTextViewText(R.id.schedule_date, "اليوم  ·  " + next.date);
        view.removeAllViews(R.id.prayer_strip);
        for (int i = 0; i < next.clocks.length; i++) {
            RemoteViews tile = new RemoteViews(c.getPackageName(), R.layout.prayer_notice_time);
            tile.setTextViewText(R.id.prayer_name, ReminderReceiver.NAMES[i]);
            tile.setTextViewText(R.id.prayer_time, next.clocks[i]);
            if (!tomorrow && i == next.index) {
                tile.setInt(R.id.time_tile, "setBackgroundResource", R.drawable.widget_gold);
                tile.setTextColor(R.id.prayer_name, 0xff382810);
                tile.setTextColor(R.id.prayer_time, 0xff382810);
            }
            view.addView(R.id.prayer_strip, tile);
        }
        return view;
    }

    static synchronized void refresh(Context c) {
        SharedPreferences p = prefs(c);
        Next next = new Next(p);
        NotificationManager manager = c.getSystemService(NotificationManager.class);
        boolean show = next.at > 0 && p.getBoolean("enabled", true) && allowed(c);
        if (show) {
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel channel = new NotificationChannel(CHANNEL, "الصلاة القادمة", NotificationManager.IMPORTANCE_LOW);
                channel.setSound(null, null);
                manager.createNotificationChannel(channel);
            }
            String city = p.getString("city", "");
            NotificationCompat.Builder notice = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_reminder).setColor(0xff3e709c)
                .setContentTitle(next.name + (next.at >= next.midnight ? " غدًا" : "") + "  ·  " + next.time)
                .setContentText(city)
                .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
                .setCustomContentView(prayerNotice(c, next, city, false))
                .setCustomBigContentView(prayerNotice(c, next, city, true))
                .setContentIntent(open(c, 0)).setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setOngoing(true).setOnlyAlertOnce(true).setSilent(true).setPriority(NotificationCompat.PRIORITY_LOW)
                .setShowWhen(false);
            try { manager.notify(ID, notice.build()); } catch (SecurityException denied) { show = false; }
        } else manager.cancel(ID);

        boolean installed = draw(c, 0) | draw(c, 3);
        draw(c, 1);
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        PendingIntent update = PendingIntent.getBroadcast(c, ID, new Intent(c, WidgetBoard.class), PendingIntent.FLAG_IMMUTABLE);
        if (next.at == 0 || (!show && !installed)) {
            alarms.cancel(update);
            return;
        }
        // Refresh the date and the five columns at local midnight.
        long boundary = (installed || show) ? Math.min(next.midnight, next.at) : next.at;
        if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) {
            try {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, boundary, update);
                return;
            } catch (SecurityException ignored) { /* Permission changed while scheduling. */ }
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, boundary, update);
    }

    static boolean draw(Context c, int kind) {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        int[] ids = manager.getAppWidgetIds(component(c, kind));
        if (ids.length == 0) return false;
        WidgetCard card = new WidgetCard(c, kind);
        for (int id : ids) {
            android.os.Bundle sizes = manager.getAppWidgetOptions(id);
            int landscape = sizes.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
            int portrait = sizes.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, landscape);
            RemoteViews views = card.render(portrait);
            if (kind == 0 && landscape != portrait) views = new RemoteViews(card.render(landscape), views);
            manager.updateAppWidget(id, views);
        }
        return true;
    }

    public abstract static class Provider extends AppWidgetProvider {
        abstract int kind();
        @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
            if (kind() == 0 || kind() == 3) refresh(c);
            else draw(c, kind());
        }
        @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, android.os.Bundle options) {
            draw(c, kind());
        }
        @Override public void onDisabled(Context c) {
            if (kind() == 0 || kind() == 3) refresh(c);
        }
    }
    public static final class Prayer extends Provider { int kind() { return 0; } }
    public static final class Adhkar extends Provider { int kind() { return 1; } }
    public static final class Khatma extends Provider { int kind() { return 2; } }
    public static final class Quick extends Provider { int kind() { return 3; } }
    public static final class Counter extends Provider { int kind() { return 4; } }
    public static final class Radio extends Provider { int kind() { return 5; } }
}
