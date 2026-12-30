package app.tmanina.reader.test;

import android.appwidget.AppWidgetManager;
import android.content.*;
import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "HomeWidgets")
public final class HomeWidgets extends Plugin {
    @Override public void load() { open(getActivity().getIntent()); }
    @Override protected void handleOnNewIntent(Intent intent) { open(intent); }

    private void open(Intent intent) {
        if (intent == null) return;
        int target = intent.getIntExtra("widgetTarget", -1);
        if (target < 0 || target > 11) return;
        intent.removeExtra("widgetTarget");
        JSObject data = new JSObject();
        data.put("target", target);
        notifyListeners("openSection", data, true);
    }

    @PluginMethod public void schedule(PluginCall call) {
        JSArray times = call.getArray("times");
        if (times == null || times.length() > 1850) {
            call.reject("Invalid timetable");
            return;
        }
        long prior = 0;
        for (int i = 0; i < times.length(); i++) {
            long value = times.optLong(i, -1);
            if (value <= prior || value % 10 > 4 || value > 1000000000L) {
                call.reject("Invalid prayer");
                return;
            }
            prior = value;
        }
        WidgetBoard.prefs(getContext()).edit().putString("times", times.toString())
            .putString("zone", call.getString("zone", "Africa/Cairo"))
            .putString("city", call.getString("city", "")).apply();
        WidgetBoard.refresh(getContext());
        call.resolve();
    }

    @PluginMethod public void progress(PluginCall call) {
        int pages = call.getInt("pages", -1);
        if (pages < 0 || pages > 604) {
            call.reject("Invalid progress");
            return;
        }
        WidgetBoard.prefs(getContext()).edit().putInt("pages", pages)
            .putString("reading", call.getString("reading", "")).apply();
        WidgetBoard.draw(getContext(), 2);
        call.resolve();
    }

    @PluginMethod public void devotions(PluginCall call) {
        SharedPreferences.Editor editor = WidgetBoard.prefs(getContext()).edit();
        for (String slot : new String[]{"morning","evening"}) {
            JSArray list = call.getArray(slot);
            if (list == null || list.length() == 0 || list.length() > 200 || list.toString().length() > 100000) {
                call.reject("Invalid selection");
                return;
            }
            editor.putString(slot, list.toString());
        }
        editor.apply();
        WidgetBoard.draw(getContext(), 1);
        call.resolve();
    }

    @PluginMethod public void configure(PluginCall call) {
        Context c = getContext();
        SharedPreferences p = WidgetBoard.prefs(c);
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        int kind = call.getInt("kind", -1);
        boolean requested = false;
        if (kind >= 0 && kind < 6) {
            int color = call.getInt("color", -1);
            int shape = call.getInt("shape", -1);
            if (color < 0 || color > 2 || shape < 0 || shape > 1) {
                call.reject("Invalid style");
                return;
            }
            String shortcuts = call.getString("shortcuts");
            if (shortcuts != null) {
                int length = kind == 3 ? 4 : 5;
                if ((kind != 0 && kind != 3) || shortcuts.length() != length || !shortcuts.matches("[0-7]+")
                        || shortcuts.matches(".*([0-7]).*\\1.*")) {
                    call.reject("Invalid shortcuts");
                    return;
                }
                p.edit().putString("shortcuts" + kind, shortcuts).apply();
            }
            p.edit().putInt("color" + kind, color).putInt("shape" + kind, shape).apply();
            WidgetBoard.draw(c, kind);
            if (call.getBoolean("pin", false) && Build.VERSION.SDK_INT >= 26 && manager.isRequestPinAppWidgetSupported()) {
                try {
                    requested = manager.requestPinAppWidget(WidgetBoard.component(c, kind), null, null);
                } catch (IllegalStateException | SecurityException ignored) {
                    // A launcher may require adding the widget manually.
                }
            }
        }
        Boolean dark = call.getBoolean("dark");
        if (dark != null && dark != p.getBoolean("dark", false)) {
            p.edit().putBoolean("dark", dark).apply();
            for (int i = 0; i < 6; i++) WidgetBoard.draw(c, i);
        }
        Boolean enabled = call.getBoolean("enabled");
        if (enabled != null) {
            p.edit().putBoolean("enabled", enabled).apply();
            WidgetBoard.refresh(c);
        }
        JSObject result = new JSObject();
        JSArray styles = new JSArray();
        for (int i = 0; i < 6; i++) {
            JSObject item = new JSObject();
            item.put("color", p.getInt("color" + i, 0));
            item.put("shape", p.getInt("shape" + i, 0));
            if (i == 0 || i == 3) item.put("shortcuts", p.getString("shortcuts" + i, i == 0 ? "01234" : "0123"));
            styles.put(item);
        }
        WidgetBoard.Next next = new WidgetBoard.Next(p);
        result.put("styles", styles);
        result.put("city", p.getString("city",""));
        result.put("date", next.date);
        result.put("zone", next.zone.getID());
        result.put("clocks", new org.json.JSONArray(java.util.Arrays.asList(next.clocks)));
        result.put("reading", p.getString("reading",""));
        result.put("counter", p.getInt("counter", 0));
        result.put("station", WidgetRadio.name(p));
        WidgetActions.Reading reading = new WidgetActions.Reading(p);
        result.put("dhikr", reading.text.substring(reading.offset, reading.end));
        result.put("requested", requested);
        result.put("enabled", p.getBoolean("enabled", true));
        result.put("available", WidgetBoard.allowed(c));
        result.put("prayer", next.name);
        result.put("at", next.at);
        result.put("time", next.time);
        result.put("pages", p.getInt("pages", 0));
        call.resolve(result);
    }
}
