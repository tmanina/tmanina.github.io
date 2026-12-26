package app.tmanina.reader.test;

import android.app.*;
import android.content.*;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONException;

public final class ReminderReceiver extends BroadcastReceiver {
    private static final String PREFS = "local_reminders_v1";
    private static final String ACTION = "app.tmanina.reader.test.ALARM";
    private static final int PRAYER = 801, NIGHT = 802, SALAWAT = 803;
    private static final String[] NAMES = {"الفجر", "الظهر", "العصر", "المغرب", "العشاء"};

    static synchronized void update(Context c, String times, int night, boolean salawat, boolean audible) {
        c.getSharedPreferences(PREFS, 0).edit().putString("times", times)
            .putBoolean("audible", audible).putInt("night", night).putBoolean("salawat", salawat).apply();
        schedule(c, System.currentTimeMillis());
    }

    private static void schedule(Context c, long now) {
        SharedPreferences prefs = c.getSharedPreferences(PREFS, 0);
        long prayer = 0;
        try {
            JSONArray list = new JSONArray(prefs.getString("times", "[]"));
            for (int i = 0; i < list.length(); i++) {
                long entry = list.optLong(i);
                if (entry / 10 * 60000L > now) { prayer = entry; break; }
            }
        } catch (JSONException ignored) { }
        arm(c, PRAYER, prayer / 10 * 60000L, (int)(prayer % 10));
        int night = prefs.getInt("night", -1);
        Calendar clock = Calendar.getInstance();
        clock.setTimeInMillis(now);
        clock.set(Calendar.HOUR_OF_DAY, Math.max(0, night / 60));
        clock.set(Calendar.MINUTE, Math.max(0, night % 60));
        clock.set(Calendar.SECOND, 0);
        clock.set(Calendar.MILLISECOND, 0);
        if (clock.getTimeInMillis() <= now) clock.add(Calendar.DATE, 1);
        arm(c, NIGHT, night < 0 ? 0 : clock.getTimeInMillis(), 0);
        arm(c, SALAWAT, prefs.getBoolean("salawat", false) ? (now / 1800000L + 1) * 1800000L : 0, 0);
    }

    private static void arm(Context c, int id, long at, int index) {
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        Intent intent = new Intent(c, ReminderReceiver.class).setAction(ACTION).putExtra("id", id);
        PendingIntent pending = PendingIntent.getBroadcast(c, id, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        c.getSharedPreferences(PREFS, 0).edit().putLong("at" + id, at).putInt("index" + id, index).apply();
        if (at == 0) {
            alarms.cancel(pending);
            c.getSystemService(NotificationManager.class).cancel(id);
            return;
        }
        if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) {
            try {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
                return;
            } catch (SecurityException revoked) { /* Permission changed during scheduling. */ }
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
    }

    @Override public void onReceive(Context c, Intent intent) {
        synchronized (ReminderReceiver.class) {
            long now = System.currentTimeMillis();
            SharedPreferences prefs = c.getSharedPreferences(PREFS, 0);
            if (ACTION.equals(intent.getAction())) {
                // Multiple alarms can fall on the same minute. Deliver all before rearming.
                for (int id = PRAYER; id <= SALAWAT; id++) {
                    long at = prefs.getLong("at" + id, 0);
                    if (at > 0 && at <= now && now - at < 15 * 60000L) {
                        notifyUser(c, id, prefs.getInt("index" + id, 0));
                    }
                }
            }
            schedule(c, now);
        }
    }

    private static void notifyUser(Context c, int id, int index) {
        if (!NotificationManagerCompat.from(c).areNotificationsEnabled()) return;
        boolean prayer = id == PRAYER;
        String title = prayer ? "حان وقت صلاة " + NAMES[index] : id == NIGHT ? "تذكير بقيام الليل" : "صلِّ على محمد ﷺ";
        boolean playing = prayer && TakbirService.play(c, index == 0, c.getSharedPreferences(PREFS, 0).getBoolean("audible", false));
        String channelId = playing ? "prayer_banner_v1" : prayer ? (index == 0 ? "fajr_v1" : "takbir_v1") : id == NIGHT ? "night_v1" : "salawat_v1";
        String channelName = playing ? "وقت الصلاة" : prayer ? (index == 0 ? "تكبير الفجر" : "تكبير الصلاة") : title;
        Uri sound = Uri.parse("android.resource://" + c.getPackageName() + "/raw/" + (index == 0 ? "takbir_fajr" : "takbir"));
        NotificationManager manager = c.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(channelId, channelName, prayer ? NotificationManager.IMPORTANCE_HIGH : NotificationManager.IMPORTANCE_DEFAULT);
            if (playing) channel.setSound(null, null);
            else if (prayer) channel.setSound(sound, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
            manager.createNotificationChannel(channel);
        }
        PendingIntent open = PendingIntent.getActivity(c, id, new Intent(c, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(c, channelId)
            .setSmallIcon(R.drawable.ic_reminder).setContentTitle("TEST · " + title)
            .setContentText("طمأنينة").setContentIntent(open).setAutoCancel(true);
        if (prayer) builder.setTimeoutAfter(2000).setPriority(NotificationCompat.PRIORITY_HIGH);
        if (Build.VERSION.SDK_INT < 26 && !playing) {
            if (prayer) builder.setSound(sound);
            else builder.setDefaults(Notification.DEFAULT_SOUND);
        }
        try {
            manager.notify(id, builder.build());
            if (prayer && Build.VERSION.SDK_INT < 26) {
                new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> manager.cancel(id), 2000);
            }
        } catch (SecurityException revoked) { /* Respect OS setting. */ }
    }
}
