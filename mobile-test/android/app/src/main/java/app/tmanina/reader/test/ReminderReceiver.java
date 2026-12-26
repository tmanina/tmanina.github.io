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
    private static final int PRAYER = 801, NIGHT = 802, SALAWAT = 803, MORNING = 804, EVENING = 805;
    private static final String[] NAMES = {"الفجر", "الظهر", "العصر", "المغرب", "العشاء"};

    static synchronized void update(Context c, String times, int night, boolean salawat, boolean audible,
                                    int minutes, boolean voice, boolean silent) {
        SharedPreferences prefs = c.getSharedPreferences(PREFS, 0);
        long now = System.currentTimeMillis();
        long anchor = prefs.getLong("salawatAnchor", 0);
        if (!prefs.getBoolean("salawat", false) || prefs.getInt("salawatMinutes", 30) != minutes
                || anchor <= 0 || anchor > now) anchor = now;
        prefs.edit().putString("times", times)
            .putLong("salawatAnchor", salawat ? anchor : 0).putInt("salawatMinutes", minutes)
            .putBoolean("salawatVoice", voice).putBoolean("salawatSilent", silent)
            .putBoolean("audible", audible).putInt("night", night).putBoolean("salawat", salawat).apply();
        schedule(c, now);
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
        arm(c, NIGHT, daily(now, prefs.getInt("night", -1)), 0);
        armOverlays(c, prefs, now);
        int minutes = prefs.getInt("salawatMinutes", 30);
        long anchor = prefs.getLong("salawatAnchor", 0);
        if (anchor <= 0 || anchor > now) {
            anchor = now;
            prefs.edit().putLong("salawatAnchor", now).apply();
        }
        arm(c, SALAWAT, prefs.getBoolean("salawat", false) ? SalawatInterval.next(now, anchor, minutes) : 0, 0);
    }

    static synchronized void adhkarTimes(Context c, int morning, int evening) {
        SharedPreferences prefs = c.getSharedPreferences(PREFS, 0);
        prefs.edit().putInt("overlayMorning", morning).putInt("overlayEvening", evening).apply();
        armOverlays(c, prefs, System.currentTimeMillis());
    }

    private static void armOverlays(Context c, SharedPreferences prefs, long now) {
        boolean allowed = android.provider.Settings.canDrawOverlays(c);
        arm(c, MORNING, allowed ? daily(now, prefs.getInt("overlayMorning", -1)) : 0, 0);
        arm(c, EVENING, allowed ? daily(now, prefs.getInt("overlayEvening", -1)) : 0, 0);
    }

    private static long daily(long now, int minute) {
        if (minute < 0) return 0;
        Calendar clock = Calendar.getInstance();
        clock.setTimeInMillis(now);
        clock.set(Calendar.HOUR_OF_DAY, minute / 60);
        clock.set(Calendar.MINUTE, minute % 60);
        clock.set(Calendar.SECOND, 0);
        clock.set(Calendar.MILLISECOND, 0);
        if (clock.getTimeInMillis() <= now) clock.add(Calendar.DATE, 1);
        return clock.getTimeInMillis();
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
                boolean prayerDue = false;
                for (int id = PRAYER; id <= SALAWAT; id++) {
                    long at = prefs.getLong("at" + id, 0);
                    if (at > 0 && at <= now && now - at < 15 * 60000L) {
                        if (id == PRAYER) prayerDue = true;
                        notifyUser(c, id, prefs.getInt("index" + id, 0), prayerDue);
                    }
                }
                for (int id = MORNING; id <= EVENING; id++) {
                    long at = prefs.getLong("at" + id, 0);
                    if (at <= 0 || at > now || now - at >= 15 * 60000L) continue;
                    PendingResult result = goAsync();
                    if (!AdhkarOverlay.show(c, id == MORNING, result::finish)) result.finish();
                    break;
                }
            }
            schedule(c, now);
        }
    }

    private static void notifyUser(Context c, int id, int index, boolean prayerDue) {
        if (!NotificationManagerCompat.from(c).areNotificationsEnabled()) return;
        boolean prayer = id == PRAYER;
        String title = prayer ? "حان وقت صلاة " + NAMES[index] : id == NIGHT ? "تذكير بقيام الليل" : "صلِّ على محمد ﷺ";
        SharedPreferences prefs = c.getSharedPreferences(PREFS, 0);
        boolean voice = id == SALAWAT && prefs.getBoolean("salawatVoice", false);
        boolean audible = prefs.getBoolean(prayer ? "audible" : "salawatSilent", false);
        int clip = voice ? R.raw.salawat : index == 0 ? R.raw.takbir_fajr : R.raw.takbir;
        boolean playing = (prayer || (voice && !prayerDue)) && TakbirService.play(c, clip, audible);
        String channelId = prayer ? (playing ? "prayer_banner_v1" : index == 0 ? "fajr_v1" : "takbir_v1")
            : id == NIGHT ? "night_v1" : voice ? (playing || prayerDue ? "salawat_banner_v1" : "salawat_voice_v1") : "salawat_v1";
        String channelName = prayer ? (playing ? "وقت الصلاة" : index == 0 ? "تكبير الفجر" : "تكبير الصلاة")
            : voice ? "تذكير صوتي بالصلاة على النبي" : title;
        Uri sound = Uri.parse("android.resource://" + c.getPackageName() + "/raw/" +
            (voice ? "salawat" : index == 0 ? "takbir_fajr" : "takbir"));
        NotificationManager manager = c.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(channelId, channelName, prayer ? NotificationManager.IMPORTANCE_HIGH : NotificationManager.IMPORTANCE_DEFAULT);
            if (playing || (voice && prayerDue)) channel.setSound(null, null);
            else if (prayer || voice) channel.setSound(sound, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
            manager.createNotificationChannel(channel);
        }
        PendingIntent open = PendingIntent.getActivity(c, id, new Intent(c, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(c, channelId)
            .setSmallIcon(R.drawable.ic_reminder).setContentTitle("TEST · " + title)
            .setContentText("طمأنينة").setContentIntent(open).setAutoCancel(true);
        if (prayer) {
            boolean inApp = PrayerAlarms.showBanner(title);
            if (inApp && playing) builder.setSilent(true);
            else builder.setPriority(NotificationCompat.PRIORITY_HIGH);
        }
        if (prayerDue && !prayer) builder.setSilent(true);
        if (Build.VERSION.SDK_INT < 26 && !playing && !(prayerDue && !prayer)) {
            if (prayer || voice) builder.setSound(sound);
            else builder.setDefaults(Notification.DEFAULT_SOUND);
        }
        try {
            manager.notify(id, builder.build());
        } catch (SecurityException revoked) { /* Respect OS setting. */ }
    }
}
