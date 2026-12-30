package app.tmanina.reader.test;

import android.content.*;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import androidx.media3.common.*;
import androidx.media3.session.MediaController;
import androidx.media3.session.SessionToken;
import com.google.common.util.concurrent.ListenableFuture;

final class WidgetRadio {
    // Same three live streams as MiniRadioPlayer. A widget intent never supplies a URL.
    private static final String[] STATIONS = {"إذاعة القرآن الكريم من القاهرة","المنشاوي - اذاعة القران الكريم","الرقية الشرعية"};
    private static final String[] URLS = {"https://stream.zeno.fm/ru2hqnplhk7uv",
        "https://radio.alhuwayni.com/listen/alminshawi/radio.mp3","https://qurango.net/radio/roqiah"};
    private static volatile String state = "";
    private static volatile boolean active;

    static String name(SharedPreferences p) { return STATIONS[p.getInt("station", 0)]; }
    static String status() { return state; }
    static boolean playing() { return active; }

    private static int station(Player player) {
        MediaItem item = player.getCurrentMediaItem();
        if (item != null && item.mediaMetadata.extras != null && item.mediaMetadata.extras.getBoolean("live")) {
            for (int i = 0; i < STATIONS.length; i++) {
                if (STATIONS[i].equals(item.mediaMetadata.title)) return i;
            }
        }
        return -1;
    }

    static void sync(Context c, Player player) {
        int index = player == null ? -1 : station(player);
        SharedPreferences p = WidgetBoard.prefs(c);
        boolean changed = index >= 0 && index != p.getInt("station", 0);
        if (changed) p.edit().putInt("station", index).apply();
        boolean live = index >= 0 && player.getPlayWhenReady() && player.getPlayerError() == null
            && player.getPlaybackState() != Player.STATE_ENDED;
        String value = index < 0 ? "" : player.getPlayerError() != null ? "تعذّر الاتصال" :
            !live ? "متوقف" : player.isPlaying() ? "بث مباشر" : "جارٍ الاتصال";
        if (!changed && live == active && value.equals(state)) return;
        state = value;
        active = live;
        WidgetBoard.draw(c, 5);
    }

    static void control(Context c, String action, BroadcastReceiver.PendingResult result) {
        Handler main = new Handler(Looper.getMainLooper());
        try {
            SessionToken token = new SessionToken(c, new ComponentName(c, ListeningService.class));
            ListenableFuture<MediaController> future = new MediaController.Builder(c, token).buildAsync();
            Runnable timeout = () -> future.cancel(false);
            main.postDelayed(timeout, 6000);
            future.addListener(() -> {
                main.removeCallbacks(timeout);
                try {
                    MediaController player = future.get();
                    if (action.equals("radioPlay") && station(player) >= 0 && player.getPlayWhenReady()
                            && player.getPlayerError() == null && player.getPlaybackState() != Player.STATE_ENDED) {
                        player.pause();
                        return;
                    }
                    SharedPreferences p = WidgetBoard.prefs(c);
                    int direction = action.equals("radioPrev") ? -1 : action.equals("radioNext") ? 1 : 0;
                    int index = (p.getInt("station", 0) + direction + URLS.length) % URLS.length;
                    String owner = "widget-radio-" + index;
                    Bundle extras = new Bundle();
                    extras.putBoolean("live", true);
                    MediaMetadata info = new MediaMetadata.Builder().setTitle(STATIONS[index])
                        .setArtist("طمأنينة · بث مباشر").setExtras(extras).build();
                    ListeningService.sleepAt(owner, 0);
                    player.setMediaItem(new MediaItem.Builder().setMediaId(owner).setUri(URLS[index]).setMediaMetadata(info).build());
                    player.setPlaybackSpeed(1f);
                    player.prepare();
                    player.play();
                } catch (Exception failure) {
                    state = "تعذّر التشغيل";
                    active = false;
                    WidgetBoard.draw(c, 5);
                } finally {
                    MediaController.releaseFuture(future);
                    result.finish();
                }
            }, main::post);
        } catch (RuntimeException unavailable) {
            result.finish();
            state = "افتح الإذاعة";
            WidgetBoard.draw(c, 5);
        }
    }
}
