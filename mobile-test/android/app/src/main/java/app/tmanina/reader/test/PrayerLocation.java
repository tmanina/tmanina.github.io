package app.tmanina.reader.test;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.location.Location;
import android.location.LocationManager;
import android.net.Uri;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import androidx.core.location.LocationManagerCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(name = "PrayerLocation", permissions = {
    @Permission(alias = "coarse", strings = { Manifest.permission.ACCESS_COARSE_LOCATION }),
    @Permission(alias = "fine", strings = { Manifest.permission.ACCESS_FINE_LOCATION })
})
public class PrayerLocation extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private CancellationSignal pending, network;
    private PluginCall request;
    private Location best;
    private final Runnable timeout = () -> finish("timeout");

    @PluginMethod public void current(PluginCall call) {
        if (getPermissionState("coarse") == PermissionState.GRANTED) granted(call);
        else requestPermissionForAliases(new String[]{"coarse", "fine"}, call, "granted");
    }

    @PermissionCallback private void granted(PluginCall call) {
        if (getPermissionState("coarse") != PermissionState.GRANTED) {
            call.reject("denied");
            return;
        }
        main.post(() -> locate(call));
    }

    @SuppressWarnings("MissingPermission")
    private void locate(PluginCall call) {
        if (pending != null) { call.reject("busy"); return; }
        LocationManager manager = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        if (manager == null || !LocationManagerCompat.isLocationEnabled(manager)) {
            call.reject("disabled");
            return;
        }
        request = call;
        CancellationSignal signal = new CancellationSignal();
        pending = signal;
        network = new CancellationSignal();
        main.postDelayed(timeout, 18000);
        boolean started = false;
        for (String provider : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) {
            try {
                if (!manager.isProviderEnabled(provider)) continue;
                LocationManagerCompat.getCurrentLocation(manager, provider, provider.equals(LocationManager.GPS_PROVIDER) ? signal : network, main::post, fix -> {
                    if (pending != signal || fix == null) return;
                    if (best == null || fix.getAccuracy() < best.getAccuracy()) best = fix;
                    if (best.getAccuracy() <= 100 || getPermissionState("fine") != PermissionState.GRANTED)
                        finish(null);
                    else main.postDelayed(() -> { if (pending == signal) finish(null); }, 2500);
                });
                started = true;
            } catch (SecurityException | IllegalArgumentException ignored) { }
        }
        if (!started) finish("unavailable");
    }

    private void finish(String error) {
        if (pending == null) return;
        main.removeCallbacks(timeout);
        CancellationSignal signal = pending;
        pending = null;
        signal.cancel();
        network.cancel();
        if (best == null) request.reject(error == null ? "unavailable" : error);
        else {
            JSObject result = new JSObject();
            result.put("latitude", best.getLatitude());
            result.put("longitude", best.getLongitude());
            result.put("accuracy", best.getAccuracy());
            request.resolve(result);
        }
        best = null;
        request = null;
    }

    @Override protected void handleOnStop() { best = null; finish("cancelled"); }
    @PluginMethod public void cancel(PluginCall call) {
        main.post(() -> { best = null; finish("cancelled"); call.resolve(); });
    }

    @PluginMethod public void settings(PluginCall call) {
        Intent intent = Boolean.TRUE.equals(call.getBoolean("app"))
            ? new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()))
            : new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
        try { getActivity().startActivity(intent); call.resolve(); }
        catch (RuntimeException e) { call.reject("unavailable"); }
    }
}
