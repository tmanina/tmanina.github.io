package app.tmanina.reader.test;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PrayerAlarms")
public class PrayerAlarms extends Plugin {
    private static volatile PrayerAlarms visible;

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
    public void preview(PluginCall call) {
        if (TakbirService.play(getContext(), call.getBoolean("fajr", false), true)) call.resolve();
        else call.reject("Check audio and notification settings");
    }

    @PluginMethod
    public void update(PluginCall call) {
        JSArray times = call.getArray("times");
        int night = call.getInt("night", -1);
        if (times == null || times.length() > 2000 || night < -1 || night >= 1440) {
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
            ReminderReceiver.update(getContext(), times.toString(), night, call.getBoolean("salawat", false), call.getBoolean("audible", false));
            call.resolve();
        } catch (RuntimeException failure) {
            call.reject("Unable to schedule reminders");
        }
    }
}
