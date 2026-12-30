package app.tmanina.reader.test;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.Calendar;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class WidgetActions {
    static final class Reading {
        final String slot, key;
        final int index, size, repeat, count, offset, end;
        final String text;
        Reading(SharedPreferences p) {
            Calendar today = Calendar.getInstance(TimeZone.getTimeZone(p.getString("zone","Africa/Cairo")));
            slot = p.getString("slot", today.get(Calendar.HOUR_OF_DAY) < 15 ? "morning" : "evening");
            key = slot + "_";
            JSONArray entries;
            try { entries = new JSONArray(p.getString(slot, "[]")); }
            catch (JSONException invalid) { entries = new JSONArray(); }
            size = entries.length();
            index = Math.min(Math.max(0, size - 1), p.getInt(key + "index", 0));
            JSONObject entry = entries.optJSONObject(index);
            text = entry == null ? "" : entry.optString("zekr");
            repeat = entry == null ? 1 : Math.max(1, entry.optInt("repeat", 1));
            count = p.getInt(key + "day" + index, -1) == today.get(Calendar.YEAR) * 1000 + today.get(Calendar.DAY_OF_YEAR)
                ? p.getInt(key + "count" + index, 0) : 0;
            offset = Math.min(text.length(), p.getInt(key + "offset", 0));
            // Break long passages only between words. Never modify the original text.
            int stop = Math.min(text.length(), offset + 34);
            int space = text.lastIndexOf(' ', stop);
            end = stop < text.length() && space > offset ? space + 1 : stop;
        }
    }

    static void perform(Context c, String action) {
        SharedPreferences p = WidgetBoard.prefs(c);
        SharedPreferences.Editor edit = p.edit();
        if (action.startsWith("count")) {
            int current = p.getInt("counter", 0);
            boolean reset = action.equals("countReset");
            long now = android.os.SystemClock.elapsedRealtime();
            long until = p.getLong("confirm", 0);
            if (reset && !(until >= now && until - now <= 4000)) {
                edit.putLong("confirm", now + 4000).apply();
                new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> WidgetBoard.draw(c, 4), 4100);
            } else {
                edit.putLong("confirm", 0).putInt("counter", reset ? 0 :
                    action.equals("countBack") ? Math.max(0, current - 1) : current + 1).apply();
            }
            WidgetBoard.draw(c, 4);
            return;
        }
        Reading r = new Reading(p);
        if (r.size == 0) return;
        switch (action) {
            case "morning": case "evening": edit.putString("slot", action); break;
            case "part": edit.putInt(r.key + "offset", r.end < r.text.length() ? r.end : 0); break;
            case "previous": case "next":
                int i = (r.index + (action.equals("next") ? 1 : -1) + r.size) % r.size;
                edit.putInt(r.key + "index", i).putInt(r.key + "offset", 0);
                break;
            case "repeat":
                Calendar day = Calendar.getInstance(TimeZone.getTimeZone(p.getString("zone","Africa/Cairo")));
                edit.putInt(r.key + "day" + r.index, day.get(Calendar.YEAR) * 1000 + day.get(Calendar.DAY_OF_YEAR))
                    .putInt(r.key + "count" + r.index, Math.min(r.repeat, r.count + 1)).putInt(r.key + "offset", 0);
                break;
            default: return;
        }
        edit.apply();
        WidgetBoard.draw(c, 1);
    }
}
