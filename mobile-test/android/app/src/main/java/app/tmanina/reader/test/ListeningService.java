package app.tmanina.reader.test;

import android.app.PendingIntent;
import android.content.Intent;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.Player;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.session.DefaultMediaNotificationProvider;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;

@androidx.annotation.OptIn(markerClass = androidx.media3.common.util.UnstableApi.class)
public final class ListeningService extends MediaSessionService {
    private MediaSession session;
    // Same-process controller and service run on the main looper. Keep the timer
    // with playback so it survives a suspended WebView or a dismissed activity.
    private static ListeningService running;
    private final android.os.Handler timer = new android.os.Handler(android.os.Looper.getMainLooper());

    static void sleepAt(String owner, long deadline) {
        ListeningService service = running;
        if (service == null) return;
        service.timer.removeCallbacksAndMessages(null);
        if (deadline <= 0) return;
        service.timer.postDelayed(() -> {
            Player player = service.session.getPlayer();
            androidx.media3.common.MediaItem item = player.getCurrentMediaItem();
            if (item != null && owner.equals(item.mediaId)) player.pause();
        }, Math.max(0L, deadline - System.currentTimeMillis()));
    }

    @Override public void onCreate() {
        super.onCreate();
        ExoPlayer player = new ExoPlayer.Builder(this).build();
        player.setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_SPEECH).build(), true);
        player.setHandleAudioBecomingNoisy(true);
        player.addListener(new Player.Listener() {
            @Override public void onEvents(Player source, Player.Events events) {
                WidgetRadio.sync(ListeningService.this, source);
            }
        });
        player.setWakeMode(C.WAKE_MODE_LOCAL);
        PendingIntent open = PendingIntent.getActivity(this, 926,
                new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        session = new MediaSession.Builder(this, player).setSessionActivity(open).build();
        running = this;
        DefaultMediaNotificationProvider notifications = new DefaultMediaNotificationProvider.Builder(this)
                .setNotificationId(926).build();
        notifications.setSmallIcon(R.drawable.ic_listening);
        setMediaNotificationProvider(notifications);
    }

    @Override public MediaSession onGetSession(MediaSession.ControllerInfo controller) {
        return session;
    }

    @Override public void onTaskRemoved(Intent root) {
        Player p = session.getPlayer();
        if (!p.getPlayWhenReady() || p.getPlaybackState() == Player.STATE_ENDED || p.getPlaybackState() == Player.STATE_IDLE) {
            stopSelf();
        }
    }

    @Override public void onDestroy() {
        running = null;
        WidgetRadio.sync(this, null);
        timer.removeCallbacksAndMessages(null);
        if (session != null) {
            session.getPlayer().release();
            session.release();
            session = null;
        }
        super.onDestroy();
    }
}
