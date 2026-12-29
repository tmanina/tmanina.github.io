package app.tmanina.reader.test;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.*;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;

@CapacitorPlugin(name = "CalendarFiles")
public class CalendarFiles extends Plugin {
    @PluginMethod public void copyImage(PluginCall call) {
        Context context = getContext();
        File image = null;
        try {
            File folder = new File(context.getCacheDir(), "matn");
            if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException();
            File[] previous = folder.listFiles();
            if (previous != null) for (File old : previous) {
                if (old.lastModified() < System.currentTimeMillis() - 86400000L) old.delete();
            }
            image = File.createTempFile("matn-", ".png", folder);
            copy(call, new FileOutputStream(image));
            try (DataInputStream in = new DataInputStream(new FileInputStream(image))) {
                if (in.readLong() != 0x89504e470d0a1a0aL) throw new IOException();
            }
            Uri uri = FileProvider.getUriForFile(context, context.getPackageName()+".fileprovider", image);
            ClipData clip = ClipData.newUri(context.getContentResolver(), "طمأنينة · متن الحديث", uri);
            ClipboardManager clipboard = (ClipboardManager)context.getSystemService(Context.CLIPBOARD_SERVICE);
            clipboard.setPrimaryClip(clip);
            call.resolve();
        } catch (Exception e) {
            if (image != null) image.delete();
            call.reject("Clipboard unavailable");
        }
    }

    @PluginMethod public void write(PluginCall call) {
        boolean pdf = call.getBoolean("pdf", false);
        String mime = pdf ? "application/pdf" : "image/jpeg";
        String name = pdf ? "Tmanina.pdf" : "Tmanina.jpg";
        try {
            if (!call.getBoolean("share", false)) {
                Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mime).putExtra(Intent.EXTRA_TITLE, name);
                startActivityForResult(call, save, "onSave");
                return;
            }
            File file = new File(getContext().getCacheDir(), name);
            copy(call, new FileOutputStream(file));
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName()+".fileprovider", file);
            Intent share = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(share, call.getBoolean("library", false) ? "مشاركة صورة من طمأنينة" : "مشاركة مواقيت الشهر"));
            call.resolve(new JSObject());
        } catch (Exception e) { call.reject("Export unavailable"); }
    }

    private void copy(PluginCall call, OutputStream stream) throws IOException {
        try (OutputStream out = stream) {
            String data = call.getString("data", "");
            if (out == null || data.isEmpty() || data.length() > 6000000) throw new IOException();
            out.write(Base64.decode(data, Base64.DEFAULT));
        }
    }

    @ActivityCallback private void onSave(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject response = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            response.put("cancelled", true);
            call.resolve(response);
            return;
        }
        try {
            copy(call, getContext().getContentResolver().openOutputStream(result.getData().getData()));
            call.resolve(response);
        } catch (Exception e) { call.reject("Cannot save calendar"); }
    }
}
