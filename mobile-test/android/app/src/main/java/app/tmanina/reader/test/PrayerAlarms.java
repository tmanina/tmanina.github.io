package app.tmanina.reader.test;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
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

    @Override public void load() {
        openAdhkar(getActivity().getIntent());
    }

    @Override protected void handleOnNewIntent(Intent intent) {
        openAdhkar(intent);
    }

    private void openAdhkar(Intent intent) {
        if (intent == null) return;
        String period = intent.getStringExtra(AdhkarOverlay.PERIOD);
        if (!"morning".equals(period) && !"evening".equals(period)) return;
        intent.removeExtra(AdhkarOverlay.PERIOD);
        JSObject data = new JSObject();
        data.put("period", period);
        notifyListeners("openAdhkar", data, true);
    }

    @PluginMethod public void overlayPermission(PluginCall call) {
        if (call.getBoolean("request", false) && !Settings.canDrawOverlays(getContext())) {
            try {
                Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + getContext().getPackageName()));
                startActivityForResult(call, intent, "onOverlaySettings");
            } catch (RuntimeException unavailable) { call.reject("Overlay settings unavailable"); }
            return;
        }
        sendOverlayPermission(call);
    }

    @ActivityCallback private void onOverlaySettings(PluginCall call, ActivityResult result) {
        if (call != null) sendOverlayPermission(call);
    }

    private void sendOverlayPermission(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", Settings.canDrawOverlays(getContext()));
        call.resolve(result);
    }

    @PluginMethod public void previewOverlay(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (AdhkarOverlay.show(getContext(), call.getBoolean("morning", true), () -> {})) call.resolve();
            else call.reject("Overlay unavailable");
        });
    }

    @PluginMethod public void adhkarTimes(PluginCall call) {
        int morning = call.getInt("morning", -1);
        int evening = call.getInt("evening", -1);
        if (morning < -1 || morning > 1439 || evening < -1 || evening > 1439) {
            call.reject("Invalid time");
            return;
        }
        ReminderReceiver.adhkarTimes(getContext(), morning, evening);
        if (morning == -1 && evening == -1) getActivity().runOnUiThread(AdhkarOverlay::dismiss);
        call.resolve();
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
