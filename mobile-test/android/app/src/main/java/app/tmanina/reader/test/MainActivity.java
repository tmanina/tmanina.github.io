package app.tmanina.reader.test;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.ServerPath;

public class MainActivity extends BridgeActivity {
    int interfaceVersion;

    @Override
    public void onCreate(Bundle state) {
        registerPlugin(PrayerAlarms.class);
        registerPlugin(HomeWidgets.class);
        registerPlugin(PrayerLocation.class);
        registerPlugin(LocalVoice.class);
        registerPlugin(Listening.class);
        registerPlugin(CalendarFiles.class);
        registerPlugin(DhikrFeedback.class);
        registerPlugin(InterfaceUpdates.class);
        interfaceVersion = InterfaceUpdates.start(this);
        if (interfaceVersion != InterfaceUpdates.apk(this) * 100) {
            String path = InterfaceUpdates.directory(this, interfaceVersion).getAbsolutePath();
            bridgeBuilder.setServerPath(new ServerPath(ServerPath.PathType.BASE_PATH, path));
        }
        super.onCreate(state);
        if (InterfaceUpdates.prefs(this).contains("trial")) {
            getWindow().getDecorView().postDelayed(() -> {
                if (!isFinishing() && !isDestroyed() &&
                    InterfaceUpdates.prefs(this).getInt("trial",0) == interfaceVersion) recreate();
            }, 20000);
        }
    }
}
