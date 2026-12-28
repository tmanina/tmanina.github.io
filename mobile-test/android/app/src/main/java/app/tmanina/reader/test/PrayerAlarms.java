package app.tmanina.reader.test;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PrayerAlarms")
public class PrayerAlarms extends Plugin {
    private static volatile PrayerAlarms visible;

    @Override public void load() {
        if (Build.VERSION.SDK_INT >= 26) {
            getContext().getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel("adhkar_daily_v1", "أذكار الصباح والمساء", NotificationManager.IMPORTANCE_HIGH));
        }
    }

    @Override protected void handleOnResume() { visible = this; }
    @Override protected void handleOnPause() { if (visible == this) visible = null; }
    @Override protected void handleOnDestroy() { if (visible == this) visible = null; }

    static boolean showBanner(String title) {
        PrayerAlarms plugin = visible;
        if (plugin == null || !plugin.hasListeners("prayerDue")) return false;
        JSObject message = new JSObject();
        message.put("title", title);
        plugin.notifyListeners("prayerDue", message);
        return true;
    }

    @PluginMethod
    public void reminderStatus(PluginCall call) {
        JSObject status = new JSObject();
        ReminderReceiver.describeNext(getContext(), status);
        status.put("optimized", Build.VERSION.SDK_INT >= 23 &&
            !getContext().getSystemService(android.os.PowerManager.class).isIgnoringBatteryOptimizations(getContext().getPackageName()));
        status.put("restricted", Build.VERSION.SDK_INT >= 28 &&
            getContext().getSystemService(android.app.ActivityManager.class).isBackgroundRestricted());
        status.put("byRecovery", ReminderReceiver.recoveredByJob(getContext()));
        status.put("restored", ReminderReceiver.lastRestore(getContext()));
        status.put("alarmMuted", getContext().getSystemService(android.media.AudioManager.class)
            .getStreamVolume(android.media.AudioManager.STREAM_ALARM) == 0);
        call.resolve(status);
    }

    @PluginMethod
    public void openReminderSettings(PluginCall call) {
        try {
            android.content.Intent intent = new android.content.Intent(
                android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                android.net.Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(intent);
            call.resolve();
        } catch (RuntimeException unavailable) {
            call.reject("Settings unavailable");
        }
    }

    @PluginMethod
    public void preview(PluginCall call) {
        int clip = call.getBoolean("salawat", false) ? R.raw.salawat
            : call.getBoolean("fajr", false) ? R.raw.takbir_fajr : R.raw.takbir;
        if (TakbirService.play(getContext(), clip, true)) call.resolve();
        else call.reject("Check audio and notification settings");
    }

    @PluginMethod
    public void update(PluginCall call) {
        JSArray times = call.getArray("times");
        int night = call.getInt("night", -1);
        int interval = call.getInt("salawatMinutes", 30);
        if (!SalawatInterval.valid(interval) || times == null || times.length() > 2000 || night < -1 || night >= 1440) {
            call.reject("Invalid schedule");
            return;
        }
        long last = 0;
        for (int i = 0; i < times.length(); i++) {
            // Each entry packs a UTC minute and a prayer index (0..4).
            long entry = times.optLong(i, -1);
            if (entry <= last || entry % 10 > 4 || entry > 1000000000L) {
                call.reject("Invalid prayer time");
                return;
            }
            last = entry;
        }
        try {
            ReminderReceiver.update(getContext(), times.toString(), night, call.getBoolean("salawat", false),
                call.getBoolean("audible", false), interval, call.getBoolean("salawatVoice", false),
                call.getBoolean("salawatSilent", false));
            call.resolve();
        } catch (RuntimeException failure) {
            call.reject("Unable to schedule reminders");
        }
    }
}
