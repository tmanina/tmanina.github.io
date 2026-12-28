package app.tmanina.reader.test;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.net.URL;
import java.net.HttpURLConnection;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import static java.nio.charset.StandardCharsets.UTF_8;

@CapacitorPlugin(name = "InterfaceUpdates")
public class InterfaceUpdates extends Plugin {
    private static final String HOST = "https://tmanina-test.pages.dev/downloads/";
    private static final ExecutorService io = Executors.newSingleThreadExecutor();
    private volatile InterfaceRelease latest;
    private volatile int progress = -1;

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("interface-test", Context.MODE_PRIVATE);
    }

    static int apk(Context context) {
        try {
            return context.getPackageManager().getPackageInfo(context.getPackageName(), 0).versionCode;
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    static File directory(Context context, int version) {
        return new File(context.getFilesDir(), "interface-" + version);
    }

    // The confirmed version remains untouched until the new WebView reports a successful mount.
    static int start(Context context) {
        SharedPreferences state = prefs(context);
        int binary = apk(context);
        int bundled = binary * 100;
        if (state.getInt("apk", 0) != binary) {
            state.edit().clear().putInt("apk", binary).putInt("active", bundled).commit();
            return bundled;
        }
        int trial = state.getInt("trial", 0);
        if (trial > 0) {
            state.edit().putInt("failed", trial).remove("trial").commit();
        }
        int active = state.getInt("active", bundled);
        if (active != bundled && !new File(directory(context,active), "index.html").isFile()) {
            state.edit().putInt("failed", active).putInt("active", bundled).commit();
            active = bundled;
        }
        int pending = state.getInt("pending", 0);
        if (pending > active && new File(directory(context,pending),"index.html").isFile() &&
            state.edit().remove("pending").putInt("trial", pending).commit()) return pending;
        if (pending != 0) state.edit().remove("pending").commit();
        return active;
    }

    @PluginMethod public void ready(PluginCall call) {
        MainActivity host = (MainActivity)getActivity();
        host.runOnUiThread(() -> {
            SharedPreferences state = prefs(host);
            int current = host.interfaceVersion;
            if (state.getInt("trial", 0) == current) {
                state.edit().putInt("active", current).remove("trial").commit();
            }
            status(call);
        });
    }

    @PluginMethod public void status(PluginCall call) {
        SharedPreferences state = prefs(getContext());
        JSObject info = new JSObject();
        info.put("apk", apk(getContext()));
        info.put("ui", ((MainActivity)getActivity()).interfaceVersion);
        info.put("pending", state.getInt("pending",0));
        info.put("failed", state.getInt("failed",0));
        info.put("progress", progress);
        call.resolve(info);
    }

    private static byte[] read(InputStream input) throws IOException {
        try (InputStream in = input; ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
            byte[] block = new byte[2048];
            for (int n; (n = in.read(block)) != -1;) {
                if (buffer.size() + n > 8192) throw new IOException();
                buffer.write(block,0,n);
            }
            return buffer.toByteArray();
        }
    }

    private static HttpURLConnection open(String name) throws IOException {
        HttpURLConnection request = (HttpURLConnection)new URL(HOST + name).openConnection();
        request.setConnectTimeout(10000);
        request.setReadTimeout(20000);
        request.setUseCaches(false);
        request.setInstanceFollowRedirects(false);
        return request;
    }

    @PluginMethod public void check(PluginCall call) {
        io.execute(() -> {
            try {
                latest = null;
                HttpURLConnection request = open("android-test.txt?check=" + System.currentTimeMillis());
                String[] parts;
                try {
                    if (request.getResponseCode() != 200) throw new IOException();
                    parts = new String(read(request.getInputStream()), UTF_8).split("\n", 2);
                } finally { request.disconnect(); }
                InterfaceRelease release = new InterfaceRelease(
                    read(getContext().getResources().openRawResource(R.raw.interface_signer)),
                    Base64.decode(parts[0], Base64.NO_WRAP), parts[1].getBytes(UTF_8));
                latest = release;
                JSObject data = new JSObject();
                data.put("ui", release.ui);
                data.put("apk", release.apk);
                data.put("minimum", release.minimum);
                data.put("size", release.size);
                data.put("notes", release.notes);
                call.resolve(data);
            } catch (Exception e) { call.reject("Update unavailable"); }
        });
    }

    private static void remove(File file) throws IOException {
        File[] files = file.listFiles();
        if (files != null) for (File child : files) remove(child);
        if (file.exists() && !file.delete()) throw new IOException();
    }

    @PluginMethod public void download(PluginCall call) {
        io.execute(() -> {
            Context context = getContext();
            File temp = new File(context.getFilesDir(),"incoming.zip");
            File staging = new File(context.getFilesDir(),"incoming-ui");
            try {
                SharedPreferences state = prefs(context);
                InterfaceRelease release = latest;
                if (release == null || release.ui != call.getInt("ui",0) || release.minimum > apk(context) ||
                    release.ui <= Math.max(state.getInt("active",0), state.getInt("failed",0)) ||
                    release.size == 0 || state.contains("pending") || state.contains("trial")) throw new IOException();
                remove(staging);
                File[] old = context.getFilesDir().listFiles();
                if (old != null) for (File file : old) {
                    if (file.getName().matches("interface-[0-9]+") &&
                        !file.equals(directory(context,state.getInt("active",0)))) remove(file);
                }
                if (context.getFilesDir().getUsableSpace() < release.size + 68L*1024*1024) {
                    call.reject("space"); return;
                }
                progress = 0;
                HttpURLConnection request = open("interface-" + release.ui + ".zip");
                try {
                    if (request.getResponseCode() != 200) throw new IOException();
                    try (InputStream in = request.getInputStream(); OutputStream out = new FileOutputStream(temp)) {
                        byte[] block = new byte[32768];
                        int total = 0;
                        for (int n; (n = in.read(block)) != -1;) {
                            total += n;
                            if (total > release.size) throw new IOException();
                            out.write(block,0,n);
                            progress = (int)(99L*total/release.size);
                        }
                    }
                } finally { request.disconnect(); }
                release.unpack(temp,staging);
                if (!staging.renameTo(directory(context,release.ui)) ||
                    !state.edit().putInt("pending", release.ui).commit()) throw new IOException();
                progress = -1;
                status(call);
            } catch (Exception e) {
                call.reject("Download failed");
            } finally {
                progress = -1;
                temp.delete();
                try { remove(staging); } catch (IOException ignored) {}
            }
        });
    }

    private boolean restarting;

    @PluginMethod public void restart(PluginCall call) {
        MainActivity host = (MainActivity)getActivity();
        host.runOnUiThread(() -> {
            int pending = prefs(host).getInt("pending", 0);
            if (restarting || host.isFinishing() || host.isDestroyed() ||
                pending <= host.interfaceVersion || !new File(directory(host, pending), "index.html").isFile()) {
                call.reject("No ready update");
                return;
            }
            restarting = true;
            call.resolve();
            host.recreate();
        });
    }

    @PluginMethod public void openApk(PluginCall call) {
        InterfaceRelease release = latest;
        if (release == null || release.apk <= apk(getContext())) {
            call.reject("No newer APK");
            return;
        }
        try {
            Uri uri = Uri.parse(HOST + "Tmanina-TEST-" + release.apk + ".apk");
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, uri));
            call.resolve();
        } catch (Exception e) { call.reject("Browser unavailable"); }
    }
}
