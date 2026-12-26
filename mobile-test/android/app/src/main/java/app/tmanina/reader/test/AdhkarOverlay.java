package app.tmanina.reader.test;

import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Gravity;
import android.view.LayoutInflater;
import android.view.View;
import android.view.WindowManager;
import android.widget.TextView;
import androidx.core.app.NotificationManagerCompat;

final class AdhkarOverlay {
    static final String PERIOD = "app.tmanina.reader.test.ADHKAR_PERIOD";
    private static Runnable closeCurrent;

    static void dismiss() {
        if (closeCurrent != null) closeCurrent.run();
    }

    static boolean show(Context context, boolean morning, Runnable finished) {
        Context app = context.getApplicationContext();
        if (!Settings.canDrawOverlays(app) || !NotificationManagerCompat.from(app).areNotificationsEnabled()
                || !app.getSystemService(PowerManager.class).isInteractive()
                || app.getSystemService(KeyguardManager.class).isKeyguardLocked()) return false;
        dismiss();
        WindowManager wm = app.getSystemService(WindowManager.class);
        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
            Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        params.y = Math.round(76 * app.getResources().getDisplayMetrics().density);
        View view = LayoutInflater.from(app).inflate(R.layout.adhkar_capsule, null);
        String label = morning ? "أذكار الصباح" : "أذكار المساء";
        ((TextView) view.findViewById(R.id.adhkar_period)).setText(label);
        View open = view.findViewById(R.id.open_adhkar);
        open.setContentDescription("افتح " + label);
        Handler handler = new Handler(Looper.getMainLooper());
        Runnable close = new Runnable() {
            @Override public void run() {
                if (closeCurrent != this) return;
                closeCurrent = null;
                handler.removeCallbacks(this);
                try { wm.removeViewImmediate(view); } catch (IllegalArgumentException ignored) { }
                finished.run();
            }
        };
        view.findViewById(R.id.close_adhkar).setOnClickListener(v -> close.run());
        open.setOnClickListener(v -> {
            close.run();
            Intent intent = new Intent(app, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra(PERIOD, morning ? "morning" : "evening");
            try { app.startActivity(intent); } catch (SecurityException ignored) { }
        });
        try { wm.addView(view, params); }
        catch (WindowManager.BadTokenException | SecurityException denied) { return false; }
        closeCurrent = close;
        view.setAlpha(0);
        view.animate().alpha(1).setDuration(180).start();
        handler.postDelayed(close, 7500);
        return true;
    }
}
