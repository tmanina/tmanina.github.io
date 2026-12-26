package app.tmanina.reader.test;

import android.app.*;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.*;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

// Plays only the bundled recordings, never an Android ringtone.
public final class TakbirService extends Service {
    private static final String CHANNEL = "prayer_clip_v1";
    private static final int ID = 811;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private MediaPlayer player;
    private AudioManager audio;
    private android.media.AudioFocusRequest focusRequest;
    private final AudioManager.OnAudioFocusChangeListener focus = change -> {
        if (change < 0) stopSelf();
    };

    static boolean play(Context c, int clip, boolean audible) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        AudioManager manager = c.getSystemService(AudioManager.class);
        if (!NotificationManagerCompat.from(c).areNotificationsEnabled()
                || (!audible && manager.getRingerMode() != AudioManager.RINGER_MODE_NORMAL)
                || manager.getStreamVolume(audible ? AudioManager.STREAM_ALARM : AudioManager.STREAM_NOTIFICATION) == 0) return false;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "التحكم في صوت التذكير", NotificationManager.IMPORTANCE_LOW);
            channel.setSound(null, null);
            nm.createNotificationChannel(channel);
            if (nm.getNotificationChannel(CHANNEL).getImportance() == NotificationManager.IMPORTANCE_NONE) return false;
        }
        try {
            ContextCompat.startForegroundService(c, new Intent(c, TakbirService.class)
                .putExtra("audible", audible).putExtra("clip", clip));
            return true;
        } catch (RuntimeException unavailable) {
            // Android may restrict background playback for an approximate alarm.
            return false;
        }
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || "stop".equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        int clip = intent.getIntExtra("clip", R.raw.takbir);
        boolean salawat = clip == R.raw.salawat;
        PendingIntent stop = PendingIntent.getService(this, ID, new Intent(this, TakbirService.class)
            .setAction("stop"), PendingIntent.FLAG_IMMUTABLE);
        Notification notification = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_reminder).setContentTitle(salawat ? "طمأنينة TEST · الصلاة على النبي" : "طمأنينة TEST · تشغيل التكبير")
            .setContentText("اضغط لإيقاف الصوت").setContentIntent(stop).setCategory(NotificationCompat.CATEGORY_ALARM)
            .setOngoing(true).addAction(R.drawable.ic_reminder, "إيقاف", stop).build();
        try {
            startForeground(ID, notification);
            release();
            audio = getSystemService(AudioManager.class);
            boolean audible = intent.getBooleanExtra("audible", false);
            AudioAttributes attrs = new AudioAttributes.Builder().setUsage(audible ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
            int result;
            if (Build.VERSION.SDK_INT >= 26) {
                focusRequest = new android.media.AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                    .setAudioAttributes(attrs).setOnAudioFocusChangeListener(focus).build();
                result = audio.requestAudioFocus(focusRequest);
            } else {
                result = audio.requestAudioFocus(focus, audible ? AudioManager.STREAM_ALARM : AudioManager.STREAM_NOTIFICATION,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
            }
            if (result != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
                stopSelf(startId);
                return START_NOT_STICKY;
            }
            player = MediaPlayer.create(this, clip, attrs, AudioManager.AUDIO_SESSION_ID_GENERATE);
            if (player == null) throw new IllegalStateException("Cannot play clip");
            player.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            player.setOnCompletionListener(mp -> stopSelf(startId));
            player.setOnErrorListener((mp, what, extra) -> { stopSelf(startId); return true; });
            handler.postDelayed(() -> stopSelf(startId), 23000);
            player.start();
        } catch (RuntimeException unavailable) {
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    private void release() {
        handler.removeCallbacksAndMessages(null);
        if (player != null) player.release();
        player = null;
        if (audio != null) {
            if (Build.VERSION.SDK_INT >= 26 && focusRequest != null) audio.abandonAudioFocusRequest(focusRequest);
            else audio.abandonAudioFocus(focus);
        }
        focusRequest = null;
        audio = null;
    }

    @Override public void onDestroy() {
        release();
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent intent) { return null; }
}
