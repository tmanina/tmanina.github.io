package app.tmanina.reader.test;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.*;

public final class WidgetBoard extends BroadcastReceiver {
    private static final String CHANNEL = "upcoming_prayer";
    private static final int ID = 2205;
    private static final Class<?>[] TYPES = {Prayer.class, Adhkar.class, Khatma.class};
    private static final int[][] BACKGROUNDS = {
        {R.drawable.widget_light, R.drawable.widget_light_square},
        {R.drawable.widget_dark, R.drawable.widget_dark_square}
    };

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("widget_board", 0); }
    static ComponentName component(Context c, int kind) { return new ComponentName(c, TYPES[kind]); }

    static final class Next {
        long at;
        String name = "", time = "";
        Next(SharedPreferences p) {
            long now = System.currentTimeMillis();
            try {
                JSONArray entries = new JSONArray(p.getString("times", "[]"));
                for (int i = 0; i < entries.length(); i++) {
                    long value = entries.getLong(i);
                    long instant = value / 10 * 60000L;
                    if (instant <= now) continue;
                    at = instant;
                    name = ReminderReceiver.NAMES[(int)(value % 10)];
                    SimpleDateFormat clock = new SimpleDateFormat("hh:mm a", new Locale("ar"));
                    clock.setTimeZone(TimeZone.getTimeZone(p.getString("zone", "Africa/Cairo")));
                    time = clock.format(new Date(at));
                    break;
                }
            } catch (JSONException ignored) { /* Schedule is rebuilt on app resume. */ }
        }
    }

    private static PendingIntent open(Context c, int target) {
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

    @Override public void onReceive(Context c, Intent intent) { refresh(c); }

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
            NotificationCompat.Builder notice = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_reminder).setColor(0xff3e709c)
                .setContentTitle("الصلاة القادمة  ·  " + next.name + "  " + next.time)
                .setContentText(p.getString("city", "") + (Build.VERSION.SDK_INT >= 24 ? "  ·  الوقت المتبقي" : ""))
                .setContentIntent(open(c, 0)).setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setOngoing(true).setOnlyAlertOnce(true).setSilent(true).setPriority(NotificationCompat.PRIORITY_LOW)
                .setWhen(next.at).setShowWhen(true);
            if (Build.VERSION.SDK_INT >= 24) notice.setUsesChronometer(true).setChronometerCountDown(true);
            try { manager.notify(ID, notice.build()); } catch (SecurityException denied) { show = false; }
        } else manager.cancel(ID);

        boolean installed = draw(c, 0);
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        PendingIntent update = PendingIntent.getBroadcast(c, ID, new Intent(c, WidgetBoard.class), PendingIntent.FLAG_IMMUTABLE);
        if (next.at == 0 || (!show && !installed)) {
            alarms.cancel(update);
            return;
        }
        // Only wake at a prayer boundary. System chronometers render the seconds.
        if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) {
            try {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.at, update);
                return;
            } catch (SecurityException ignored) { /* Permission changed while scheduling. */ }
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.at, update);
    }

    static boolean draw(Context c, int kind) {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        int[] ids = manager.getAppWidgetIds(component(c, kind));
        if (ids.length == 0) return false;
        SharedPreferences p = prefs(c);
        RemoteViews card = new RemoteViews(c.getPackageName(), R.layout.widget_card);
        int color = p.getInt("color" + kind, 0);
        boolean dark = color == 0 ? p.getBoolean("dark", false) : color == 2;
        int accent = dark ? 0xffe3c990 : 0xff345f89;
        int text = dark ? 0xfff7f6f3 : 0xff233549;
        card.setInt(R.id.card, "setBackgroundResource", BACKGROUNDS[dark ? 1 : 0][p.getInt("shape" + kind, 0)]);
        card.setTextColor(R.id.heading, accent);
        card.setTextColor(R.id.remaining, accent);
        card.setTextColor(R.id.detail, text);
        card.setTextColor(R.id.morning, text);
        card.setTextColor(R.id.evening, text);
        if (Build.VERSION.SDK_INT >= 31) {
            card.setColorStateList(R.id.progress, "setProgressTintList", android.content.res.ColorStateList.valueOf(accent));
        }
        card.setOnClickPendingIntent(R.id.card, open(c, kind == 2 ? 3 : kind));
        if (kind == 0) {
            Next next = new Next(p);
            card.setTextViewText(R.id.heading, "الصلاة القادمة");
            card.setTextViewText(R.id.detail, next.at == 0 ? "افتح المواقيت للتحديث" : next.name + "  ·  " + next.time);
            if (next.at > 0 && Build.VERSION.SDK_INT >= 24) {
                card.setViewVisibility(R.id.remaining, View.VISIBLE);
                card.setChronometerCountDown(R.id.remaining, true);
                card.setChronometer(R.id.remaining, SystemClock.elapsedRealtime() + next.at - System.currentTimeMillis(), null, true);
            }
        } else if (kind == 1) {
            card.setTextViewText(R.id.heading, "ورد الأذكار");
            card.setViewVisibility(R.id.detail, View.GONE);
            card.setViewVisibility(R.id.choices, View.VISIBLE);
            card.setOnClickPendingIntent(R.id.morning, open(c, 1));
            card.setOnClickPendingIntent(R.id.evening, open(c, 2));
        } else {
            int pages = p.getInt("pages", 0);
            card.setTextViewText(R.id.heading, "ختمتي  ·  " + (pages * 100 / 604) + "٪");
            card.setTextViewText(R.id.detail, pages == 604 ? "أتممت الختمة" : pages + " من 604 صفحة");
            card.setViewVisibility(R.id.progress, View.VISIBLE);
            card.setProgressBar(R.id.progress, 604, pages, false);
        }
        manager.updateAppWidget(ids, card);
        return true;
    }

    public static class Prayer extends AppWidgetProvider {
        @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { refresh(c); }
        @Override public void onDisabled(Context c) { refresh(c); }
    }
    public static class Adhkar extends AppWidgetProvider {
        @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { draw(c, 1); }
    }
    public static class Khatma extends AppWidgetProvider {
        @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { draw(c, 2); }
    }
}
