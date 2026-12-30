package app.tmanina.reader.test;

import android.Manifest;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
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
import java.util.Locale;
import java.util.LinkedHashSet;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;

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

    // Only invoked by the separate, explicit consent button. The phone's
    // speech provider may process audio online. We receive only the transcript.
    @PluginMethod public void phoneDictation(PluginCall call) {
        main.post(() -> {
            if (pending != null) { call.reject("busy"); return; }
            if (getPermissionState("mic") != PermissionState.GRANTED) {
                call.reject("denied");
                return;
            }
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en".equals(call.getString("language")) ? "en-US" : "ar-EG");
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            try { startActivityForResult(call, intent, "onDictation"); }
            catch (RuntimeException unavailable) { call.reject("noProvider"); }
        });
    }

    @ActivityCallback private void onDictation(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != android.app.Activity.RESULT_OK) {
            call.reject("cancelled");
            return;
        }
        Intent data = result.getData();
        ArrayList<String> matches = data == null ? null : data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        String text = matches == null || matches.isEmpty() || matches.get(0) == null ? "" : matches.get(0).trim();
        if (text.isEmpty() || text.length() > 300) { call.reject("retry"); return; }
        JSObject response = new JSObject();
        response.put("text", text);
        call.resolve(response);
    }

    private Runnable probeTimeout;

    private void start(PluginCall call) {
        String language = "en".equals(call.getString("language")) ? "en" : "ar";
        LinkedHashSet<String> tags = new LinkedHashSet<>();
        tags.add(language.equals("en") ? "en-US" : "ar-EG");
        Locale device = Locale.getDefault();
        if (device.getLanguage().equals(language)) tags.add(device.toLanguageTag());
        tags.add(language);
        tags.add(language.equals("en") ? "en-GB" : "ar-SA");
        attempt(call, new ArrayList<>(tags), true);
    }

    private void attempt(PluginCall call, ArrayList<String> tags, boolean probe) {
        if (pending != call) return;
        if (Build.VERSION.SDK_INT < 31) { finish("unsupported", null); return; }
        try {
            // Check service availability after permission, never switch providers automatically.
            if (!SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) {
                finish("unsupported", null);
                return;
            }
            recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
            SpeechRecognizer current = recognizer;
            recognizer.setRecognitionListener(new RecognitionListener() {
                public void onResults(Bundle data) {
                    if (pending != call || current != recognizer) return;
                    ArrayList<String> results = data.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    String text = results == null || results.isEmpty() ? "" : results.get(0).trim();
                    if (text.isEmpty() || text.length() > 300) finish("retry", null);
                    else finish(null, text);
                }
                public void onError(int code) {
                    if (pending != call || current != recognizer) return;
                    if (code == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) finish("denied", null);
                    else if (code == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED ||
                             code == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE) {
                        if (tags.isEmpty()) { finish("language", null); return; }
                        releaseRecognizer();
                        main.post(() -> attempt(call, tags, false));
                    }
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
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, tags.remove(0));
            intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            main.postDelayed(timeout, 15000);
            if (probe && Build.VERSION.SDK_INT >= 33) checkLanguages(current, intent);
            else current.startListening(intent);
        } catch (RuntimeException ex) { finish("unsupported", null); }
    }

    @android.annotation.TargetApi(33)
    private void checkLanguages(SpeechRecognizer current, Intent intent) {
        // Some providers never answer the support query. Try the requested locale anyway.
        probeTimeout = () -> begin(current, intent, null);
        main.postDelayed(probeTimeout, 1200);
        try {
            current.checkRecognitionSupport(intent, main::post, new RecognitionSupportCallback() {
                public void onSupportResult(RecognitionSupport support) {
                    String requested = intent.getStringExtra(RecognizerIntent.EXTRA_LANGUAGE);
                    String match = null;
                    for (String tag : support.getInstalledOnDeviceLanguages()) {
                        String normalized = tag.replace('_', '-');
                        if (requested.equalsIgnoreCase(normalized)) { match = normalized; break; }
                        if (match == null && Locale.forLanguageTag(normalized).getLanguage()
                                .equals(Locale.forLanguageTag(requested).getLanguage())) match = normalized;
                    }
                    begin(current, intent, match);
                }
                public void onError(int code) { begin(current, intent, null); }
            });
        } catch (RuntimeException ex) { begin(current, intent, null); }
    }

    private void begin(SpeechRecognizer current, Intent intent, String tag) {
        if (current != recognizer || probeTimeout == null) return;
        main.removeCallbacks(probeTimeout);
        probeTimeout = null;
        if (tag != null) intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag);
        try { current.startListening(intent); }
        catch (RuntimeException ex) { finish("unsupported", null); }
    }

    private void releaseRecognizer() {
        main.removeCallbacks(timeout);
        if (probeTimeout != null) main.removeCallbacks(probeTimeout);
        probeTimeout = null;
        SpeechRecognizer old = recognizer;
        recognizer = null;
        if (old != null) {
            old.cancel();
            old.destroy();
        }
    }

    private void finish(String error, String text) {
        PluginCall call = pending;
        pending = null;
        releaseRecognizer();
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
