package app.tmanina.reader.test;

import android.os.Build;
import android.view.HapticFeedbackConstants;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DhikrFeedback")
public class DhikrFeedback extends Plugin {
    @PluginMethod public void tap(PluginCall call) {
        boolean goal = call.getBoolean("goal", false);
        getActivity().runOnUiThread(() -> {
            int feedback = HapticFeedbackConstants.VIRTUAL_KEY;
            if (goal) feedback = Build.VERSION.SDK_INT >= 30
                ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.LONG_PRESS;
            getBridge().getWebView().performHapticFeedback(feedback);
            call.resolve();
        });
    }
}
