package app.tmanina.reader.test;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

@CapacitorPlugin(name = "LocalVoice", permissions = {
    @Permission(alias = "mic", strings = {Manifest.permission.RECORD_AUDIO})
})
public class LocalVoice extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private PluginCall pending;
    private SpeechRecognizer recognizer;
    private final Runnable timeout = () -> finish("timeout", null);

    @PluginMethod public void listen(PluginCall call) {
        main.post(() -> {
            if (pending != null) { call.reject("busy"); return; }
            if (Build.VERSION.SDK_INT < 31 ||
                !SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) {
                call.reject("unsupported");
                return;
            }
            pending = call;
            if (getPermissionState("mic") == PermissionState.GRANTED) start(call);
            else requestPermissionForAlias("mic", call, "granted");
        });
    }

    @PermissionCallback private void granted(PluginCall call) {
        main.post(() -> {
            if (call != pending) return;
            if (getPermissionState("mic") != PermissionState.GRANTED) finish("denied", null);
            else start(call);
        });
    }

    private void start(PluginCall call) {
        if (Build.VERSION.SDK_INT < 31) { finish("unsupported", null); return; }
        try {
            // Never fall back to the system's network-capable recognizer.
            recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
            recognizer.setRecognitionListener(new RecognitionListener() {
                public void onResults(Bundle data) {
                    if (pending != call) return;
                    ArrayList<String> results = data.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    String text = results == null || results.isEmpty() ? "" : results.get(0).trim();
                    if (text.isEmpty() || text.length() > 300) finish("retry", null);
                    else finish(null, text);
                }
                public void onError(int code) {
                    if (pending != call) return;
                    if (code == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) finish("denied", null);
                    else if (code == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED ||
                             code == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE) finish("language", null);
                    else finish("retry", null);
                }
                public void onReadyForSpeech(Bundle b) {}
                public void onBeginningOfSpeech() {}
                public void onRmsChanged(float rms) {}
                public void onBufferReceived(byte[] bytes) {}
                public void onEndOfSpeech() {}
                public void onPartialResults(Bundle b) {}
                public void onEvent(int type, Bundle b) {}
            });
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en".equals(call.getString("language")) ? "en-US" : "ar-EG");
            intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            main.postDelayed(timeout, 15000);
            recognizer.startListening(intent);
        } catch (RuntimeException ex) { finish("unsupported", null); }
    }

    private void finish(String error, String text) {
        PluginCall call = pending;
        pending = null;
        main.removeCallbacks(timeout);
        if (recognizer != null) {
            recognizer.cancel();
            recognizer.destroy();
            recognizer = null;
        }
        if (call == null) return;
        if (error != null) call.reject(error);
        else {
            JSObject result = new JSObject();
            result.put("text", text);
            call.resolve(result);
        }
    }

    @PluginMethod public void cancel(PluginCall call) {
        main.post(() -> { finish("cancelled", null); call.resolve(); });
    }
    @Override protected void handleOnPause() {
        if (recognizer != null) finish("cancelled", null);
    }
    @Override protected void handleOnStop() { finish("cancelled", null); }
    @Override protected void handleOnDestroy() { finish("cancelled", null); }
}
