package app.tmanina.reader.test;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        registerPlugin(PrayerAlarms.class);
        registerPlugin(Listening.class);
        registerPlugin(CalendarFiles.class);
        super.onCreate(state);
    }
}
