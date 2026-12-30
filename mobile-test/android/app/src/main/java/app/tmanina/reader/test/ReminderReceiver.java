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
    static final String[] NAMES = {"الفجر", "الظهر", "العصر", "المغرب", "العشاء"};

    // Only the recurring reminder needs to be available before first unlock.
    private static Context bootContext(Context c) {
        return Build.VERSION.SDK_INT >= 24 ? c.createDeviceProtectedStorageContext() : c;
    }

    private static boolean locked(Context c) {
        return Build.VERSION.SDK_INT >= 24 && !c.getSystemService(android.os.UserManager.class).isUserUnlocked();
    }

    // Read the same deadlines as onReceive, without rescheduling an alarm.
    static synchronized void describeNext(Context c, com.getcapacitor.JSObject status) {
        long now = System.currentTimeMillis();
        long next = Long.MAX_VALUE;
        for (int id = PRAYER; id <= SALAWAT; id++) {
            Context storage = id == SALAWAT ? bootContext(c) : c;
            SharedPreferences prefs = storage.getSharedPreferences(PREFS, 0);
            long at = prefs.getLong("at" + id, 0);
            if (at <= now || at >= next) continue;
            next = at;
            int index = prefs.getInt("index" + id, 0);
            String label = id == NIGHT ? "قيام الليل" : "الصلاة على النبي ﷺ";
            if (id == PRAYER) label = index >= 0 && index < NAMES.length ? NAMES[index] : "الصلاة";
            status.put("nextAlarm", at);
            status.put("nextName", label);
        }
    }

    static long lastRestore(Context c) {
        long restored = bootContext(c).getSharedPreferences(PREFS, 0).getLong("restored", 0);
        return restored >= System.currentTimeMillis() - android.os.SystemClock.elapsedRealtime() ? restored : 0;
    }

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
        ReminderRecovery.configure(c, salawat || night >= 0 || times.length() > 2);
    }

    static synchronized void recoverIfNeeded(Context c) {
        if (locked(c)) return;
        long now = System.currentTimeMillis();
        SharedPreferences prefs = c.getSharedPreferences(PREFS, 0);
        // Do not move an alarm already scheduled in this boot, even if it is late.
        if (prefs.getLong("lastArmed", 0) >= now - android.os.SystemClock.elapsedRealtime()) return;
        schedule(c, now);
        if (prefs.getBoolean("salawat", false)) {
            bootContext(c).getSharedPreferences(PREFS, 0).edit().putLong("restored", now)
                .putBoolean("byRecovery", true).apply();
        }
    }

    static boolean recoveredByJob(Context c) {
        return lastRestore(c) > 0 && bootContext(c).getSharedPreferences(PREFS, 0).getBoolean("byRecovery", false);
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
        // Retire TEST 5–7 bubble alarms once, keeping the regular reminders.
        if (prefs.contains("overlayMorning") || prefs.contains("overlayEvening")) {
            arm(c, MORNING, 0, 0);
            arm(c, EVENING, 0, 0);
            prefs.edit().remove("overlayMorning").remove("overlayEvening").apply();
        }
        Context boot = bootContext(c);
        if (Build.VERSION.SDK_INT >= 24) {
            SharedPreferences.Editor state = boot.getSharedPreferences(PREFS, 0).edit();
            if (prefs.getBoolean("salawat", false)) {
                state.putBoolean("salawat", true)
                    .putInt("salawatMinutes", prefs.getInt("salawatMinutes", 30))
                    .putLong("salawatAnchor", prefs.getLong("salawatAnchor", 0))
                    .putBoolean("salawatVoice", prefs.getBoolean("salawatVoice", false))
                    .putBoolean("salawatSilent", prefs.getBoolean("salawatSilent", false)).apply();
            } else state.clear().apply();
        }
        scheduleSalawat(boot, now);
        prefs.edit().putLong("lastArmed", now).apply();
    }

    private static void scheduleSalawat(Context c, long now) {
        SharedPreferences prefs = c.getSharedPreferences(PREFS, 0);
        int minutes = prefs.getInt("salawatMinutes", 30);
        long anchor = prefs.getLong("salawatAnchor", 0);
        long delivered = prefs.getLong("lastSalawat", 0);
        if (delivered > now || !prefs.getBoolean("salawat", false)) {
            prefs.edit().remove("lastSalawat").apply();
        } else {
            anchor = Math.max(anchor, delivered);
        }
        if (anchor <= 0 || anchor > now) {
            anchor = now;
            prefs.edit().putLong("salawatAnchor", now).apply();
        }
        arm(c, SALAWAT, prefs.getBoolean("salawat", false) && SalawatInterval.valid(minutes)
            ? SalawatInterval.next(now, anchor, minutes) : 0, 0);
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
            Context boot = bootContext(c);
            boolean beforeUnlock = locked(c);
            String action = intent.getAction();
            if (!beforeUnlock && !ACTION.equals(action)) WidgetBoard.refresh(c);
            if (!beforeUnlock && (Intent.ACTION_MY_PACKAGE_REPLACED.equals(action) || Intent.ACTION_BOOT_COMPLETED.equals(action))) {
                for (int kind : new int[]{2, 4, 5}) WidgetBoard.draw(c, kind);
            }
            if (ACTION.equals(action)) {
                boolean prayerDue = false;
                for (int id = beforeUnlock ? SALAWAT : PRAYER; id <= SALAWAT; id++) {
                    Context storage = id == SALAWAT ? boot : c;
                    SharedPreferences prefs = storage.getSharedPreferences(PREFS, 0);
                    long at = prefs.getLong("at" + id, 0);
                    // Coalesce delayed recurring reminders into one, then wait a full interval.
                    if (at > 0 && at <= now && (id == SALAWAT || now - at < 15 * 60000L)) {
                        if (id == SALAWAT) prefs.edit().putLong("lastSalawat", now).apply();
                        if (id == PRAYER) prayerDue = true;
                        notifyUser(storage, id, prefs.getInt("index" + id, 0), prayerDue);
                    }
                }
            }
            // Boot only schedules future alarms. The same PendingIntent replaces the
            // early alarm on unlock without starting playback from the boot broadcast.
            if (beforeUnlock) scheduleSalawat(boot, now);
            else schedule(c, now);
            if (Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_LOCKED_BOOT_COMPLETED.equals(action)
                    || "android.intent.action.QUICKBOOT_POWERON".equals(action)) {
                SharedPreferences state = boot.getSharedPreferences(PREFS, 0);
                if (state.getBoolean("salawat", false)) state.edit().putLong("restored", now).putBoolean("byRecovery", false).apply();
            }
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
        boolean alarmFallback = voice && audible && !playing && !prayerDue;
        String channelId = alarmFallback ? "salawat_alarm_v1" : prayer ? (playing ? "prayer_banner_v1" : index == 0 ? "fajr_v1" : "takbir_v1")
            : id == NIGHT ? "night_v1" : voice ? (playing || prayerDue ? "salawat_banner_v1" : "salawat_voice_v1") : "salawat_v1";
        String channelName = prayer ? (playing ? "وقت الصلاة" : index == 0 ? "تكبير الفجر" : "تكبير الصلاة")
            : voice ? "تذكير صوتي بالصلاة على النبي" : title;
        Uri sound = Uri.parse("android.resource://" + c.getPackageName() + "/raw/" +
            (voice ? "salawat" : index == 0 ? "takbir_fajr" : "takbir"));
        NotificationManager manager = c.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(channelId, channelName, prayer ? NotificationManager.IMPORTANCE_HIGH : NotificationManager.IMPORTANCE_DEFAULT);
            if (playing || (voice && prayerDue)) channel.setSound(null, null);
            else if (prayer || voice) channel.setSound(sound, new AudioAttributes.Builder().setUsage(alarmFallback ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_NOTIFICATION).build());
            manager.createNotificationChannel(channel);
        }
        PendingIntent open = PendingIntent.getActivity(c, id, new Intent(c, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(c, channelId)
            .setSmallIcon(R.drawable.ic_listening).setContentTitle(title)
            .setLargeIcon(android.graphics.BitmapFactory.decodeResource(c.getResources(), R.drawable.test_mark))
            .setContentText("طمأنينة").setContentIntent(open).setAutoCancel(true);
        boolean inApp = (prayer || !prayerDue) && PrayerAlarms.showBanner(title);
        if (prayer) {
            if (inApp && playing) builder.setSilent(true);
            else builder.setPriority(NotificationCompat.PRIORITY_HIGH);
        }
        if (prayerDue && !prayer) builder.setSilent(true);
        if (Build.VERSION.SDK_INT < 26 && !playing && !(prayerDue && !prayer)) {
            if (alarmFallback) builder.setSound(sound, android.media.AudioManager.STREAM_ALARM);
            else if (prayer || voice) builder.setSound(sound);
            else builder.setDefaults(Notification.DEFAULT_SOUND);
        }
        try {
            manager.notify(id, builder.build());
        } catch (SecurityException revoked) { /* Respect OS setting. */ }
    }
}
