package app.tmanina.reader.test;

import android.content.ComponentName;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import androidx.media3.common.*;
import androidx.media3.session.MediaController;
import androidx.media3.session.SessionToken;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.common.util.concurrent.ListenableFuture;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

@CapacitorPlugin(name = "Listening")
public final class Listening extends Plugin implements Player.Listener {
    private final Handler main = new Handler(Looper.getMainLooper());
    private ListenableFuture<MediaController> connection;
    private MediaController player;
    private byte[] logo;
    private boolean destroyed;

    @Override public void load() {
        try (InputStream stream = getContext().getResources().openRawResource(R.drawable.test_mark);
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int n;
            while ((n = stream.read(buffer)) != -1) out.write(buffer, 0, n);
            logo = out.toByteArray();
        } catch (java.io.IOException ignored) { }
    }

    @PluginMethod public void control(PluginCall call) {
        main.post(() -> {
            if (destroyed) { call.reject("Closed"); return; }
            if (player != null && !player.isConnected()) {
                player.release();
                player = null;
                connection = null;
            }
            if (connection == null) {
                try {
                    SessionToken token = new SessionToken(getContext(), new ComponentName(getContext(), ListeningService.class));
                    connection = new MediaController.Builder(getContext(), token).buildAsync();
                } catch (RuntimeException unavailable) {
                    call.reject("Playback unavailable");
                    return;
                }
            }
            connection.addListener(() -> {
                if (destroyed) return;
                try {
                    if (player == null) {
                        player = connection.get();
                        player.addListener(this);
                    }
                    apply(call);
                    call.resolve();
                } catch (Exception e) {
                    if (player == null) connection = null;
                    call.reject("Playback unavailable");
                }
            }, main::post);
        });
    }

    private void apply(PluginCall call) {
        String action = call.getString("action", "");
        String owner = call.getString("owner", "");
        MediaItem current = player.getCurrentMediaItem();
        boolean mine = current != null && current.mediaId.equals(owner);
        if (action.equals("play")) {
            String source = call.getString("url", "");
            Uri uri = Uri.parse(source);
            if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null) {
                throw new IllegalArgumentException();
            }
            if (!mine) {
                android.os.Bundle extras = new android.os.Bundle();
                extras.putBoolean("live", call.getBoolean("live", false));
                MediaMetadata.Builder info = new MediaMetadata.Builder()
                        .setTitle(call.getString("title", "طمأنينة"))
                        .setArtist(call.getString("artist", "طمأنينة TEST"))
                        .setAlbumTitle("طمأنينة").setExtras(extras);
                if (logo != null) info.setArtworkData(logo, MediaMetadata.PICTURE_TYPE_FRONT_COVER);
                player.setMediaItem(new MediaItem.Builder().setMediaId(owner).setUri(uri).setMediaMetadata(info.build()).build());
            } else if (player.getPlaybackState() == Player.STATE_ENDED || call.getBoolean("live", false)) {
                player.seekToDefaultPosition();
            }
            if (!mine || call.getData().has("sleepAt")) ListeningService.sleepAt(owner, call.getData().optLong("sleepAt", 0L));
            player.setVolume(call.getFloat("volume", 1f));
            player.setPlaybackSpeed(call.getFloat("rate", 1f));
            player.prepare();
            player.play();
        } else if (mine) {
            switch (action) {
                case "resume":
                    if (player.getPlaybackState() == Player.STATE_ENDED) player.seekToDefaultPosition();
                    player.prepare();
                    player.play();
                    break;
                case "pause": player.pause(); break;
                case "sleep": ListeningService.sleepAt(owner, call.getData().optLong("sleepAt", 0L)); break;
                case "stop": ListeningService.sleepAt(owner, 0L); player.stop(); player.clearMediaItems(); break;
                case "seek": player.seekTo(call.getData().optLong("position", 0L)); break;
                case "volume": player.setVolume(call.getFloat("volume", 1f)); break;
                case "rate": player.setPlaybackSpeed(call.getFloat("rate", 1f)); break;
            }
        }
        publish();
    }

    private final Runnable tick = this::publish;
    @Override public void onEvents(Player source, Player.Events events) { publish(); }
    private void publish() {
        main.removeCallbacks(tick);
        if (player == null || destroyed) return;
        MediaItem item = player.getCurrentMediaItem();
        JSObject state = new JSObject();
        state.put("owner", item == null ? "" : item.mediaId);
        if (item != null) {
            state.put("title", item.mediaMetadata.title);
            state.put("artist", item.mediaMetadata.artist);
            state.put("live", item.mediaMetadata.extras != null && item.mediaMetadata.extras.getBoolean("live"));
        }
        state.put("playing", player.isPlaying());
        state.put("loading", player.getPlayWhenReady() && player.getPlaybackState() == Player.STATE_BUFFERING);
        state.put("ended", player.getPlaybackState() == Player.STATE_ENDED);
        state.put("error", player.getPlayerError() != null);
        state.put("position", player.getCurrentPosition());
        state.put("duration", Math.max(0, player.getDuration()));
        notifyListeners("state", state);
        if (player.isPlaying() && player.getDuration() > 0) main.postDelayed(tick, 1000);
    }

    @Override protected void handleOnDestroy() {
        main.post(() -> {
            destroyed = true;
            main.removeCallbacks(tick);
            if (player != null) player.removeListener(this);
            if (connection != null) MediaController.releaseFuture(connection);
        });
    }
}
