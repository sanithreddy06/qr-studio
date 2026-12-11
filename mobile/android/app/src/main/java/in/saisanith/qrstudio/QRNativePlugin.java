package in.saisanith.qrstudio;

import android.Manifest;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.MimeTypeMap;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import org.json.JSONObject;

/**
 * Native helpers the web app reaches through the injected shim (res/raw/native_shim.js):
 * save exports to Downloads, copy text and images, and open the Android share sheet.
 */
@CapacitorPlugin(
    name = "QRNative",
    permissions = { @Permission(alias = "storage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE }) }
)
public class QRNativePlugin extends Plugin {

    static final String FOLDER = "QR Studio";

    @PluginMethod
    public void saveFile(PluginCall call) {
        if (call.getString("data") == null) {
            call.reject("No file data");
            return;
        }
        // Android 10+ writes to Downloads through MediaStore without any permission.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && getPermissionState("storage") != PermissionState.GRANTED) {
            requestPermissionForAlias("storage", call, "storagePermissionCallback");
            return;
        }
        saveInBackground(call);
    }

    @PermissionCallback
    private void storagePermissionCallback(PluginCall call) {
        if (getPermissionState("storage") == PermissionState.GRANTED) {
            saveInBackground(call);
        } else {
            toast("Allow storage access to save files to Downloads");
            call.reject("Storage permission denied");
        }
    }

    private void saveInBackground(PluginCall call) {
        execute(() -> {
            try {
                byte[] bytes = Base64.decode(call.getString("data"), Base64.DEFAULT);
                String name = safeName(call.getString("filename", "qr-code"));
                String mime = mimeFor(name, call.getString("mimeType"));
                Uri uri = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? saveWithMediaStore(bytes, name, mime) : saveLegacy(bytes, name, mime);
                toast("Saved to Downloads/" + FOLDER);
                JSObject ret = new JSObject();
                ret.put("uri", uri.toString());
                call.resolve(ret);
            } catch (Exception e) {
                toast("Couldn't save the file");
                call.reject("Save failed: " + e.getMessage(), e);
            }
        });
    }

    private Uri saveWithMediaStore(byte[] bytes, String name, String mime) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + FOLDER);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IOException("MediaStore insert failed");
        try (OutputStream out = resolver.openOutputStream(uri)) {
            if (out == null) throw new IOException("Cannot open output");
            out.write(bytes);
        } catch (IOException e) {
            resolver.delete(uri, null, null);
            throw e;
        }
        values.clear();
        values.put(MediaStore.MediaColumns.IS_PENDING, 0);
        resolver.update(uri, values, null, null);
        return uri;
    }

    @SuppressWarnings("deprecation")
    private Uri saveLegacy(byte[] bytes, String name, String mime) throws IOException {
        File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), FOLDER);
        if (!dir.exists() && !dir.mkdirs()) throw new IOException("Cannot create " + dir);
        File file = uniqueFile(dir, name);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        }
        MediaScannerConnection.scanFile(getContext(), new String[] { file.getAbsolutePath() }, new String[] { mime }, null);
        return Uri.fromFile(file);
    }

    @PluginMethod
    public void copyText(PluginCall call) {
        String text = call.getString("text", "");
        clipboard().setPrimaryClip(ClipData.newPlainText("QR Studio", text));
        call.resolve();
    }

    @PluginMethod
    public void copyImage(PluginCall call) {
        try {
            String mime = call.getString("mimeType", "image/png");
            String ext = "image/jpeg".equals(mime) ? "jpg" : "png";
            File file = writeCache("clipboard", "qr-code." + ext, Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            Uri uri = FileProvider.getUriForFile(getContext(), authority(), file);
            ClipData clip = ClipData.newUri(getContext().getContentResolver(), "QR code", uri);
            clipboard().setPrimaryClip(clip);
            call.resolve();
        } catch (Exception e) {
            call.reject("Copy failed: " + e.getMessage(), e);
        }
    }

    /** Mirrors navigator.share({ title, text, url, files }). Files arrive as { data, filename, mimeType }. */
    @PluginMethod
    public void share(PluginCall call) {
        try {
            String title = call.getString("title");
            String text = joinText(call.getString("text"), call.getString("url"));
            JSArray files = call.getArray("files", new JSArray());
            ArrayList<Uri> uris = new ArrayList<>();
            String mime = null;
            for (int i = 0; i < files.length(); i++) {
                JSONObject f = files.getJSONObject(i);
                String name = safeName(f.optString("filename", "qr-code"));
                String type = mimeFor(name, f.optString("mimeType", null));
                mime = mime == null || mime.equals(type) ? type : "*/*";
                File file = writeCache("share", name, Base64.decode(f.getString("data"), Base64.DEFAULT));
                uris.add(FileProvider.getUriForFile(getContext(), authority(), file));
            }

            Intent send;
            if (uris.size() > 1) {
                send = new Intent(Intent.ACTION_SEND_MULTIPLE);
                send.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            } else {
                send = new Intent(Intent.ACTION_SEND);
                if (uris.size() == 1) send.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            }
            send.setType(uris.isEmpty() ? "text/plain" : mime);
            if (text != null) send.putExtra(Intent.EXTRA_TEXT, text);
            if (title != null) send.putExtra(Intent.EXTRA_SUBJECT, title);
            if (!uris.isEmpty()) {
                ClipData clip = ClipData.newRawUri(null, uris.get(0));
                for (int i = 1; i < uris.size(); i++) clip.addItem(new ClipData.Item(uris.get(i)));
                send.setClipData(clip);
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
            Intent chooser = Intent.createChooser(send, title != null ? title : "Share");
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject("Share failed: " + e.getMessage(), e);
        }
    }

    // --- helpers ---

    private ClipboardManager clipboard() {
        return (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
    }

    private String authority() {
        return getContext().getPackageName() + ".fileprovider";
    }

    private File writeCache(String sub, String name, byte[] bytes) throws IOException {
        File dir = new File(getContext().getCacheDir(), sub);
        if (dir.exists()) {
            File[] old = dir.listFiles();
            if (old != null) {
                for (File f : old) {
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                }
            }
        } else if (!dir.mkdirs()) {
            throw new IOException("Cannot create cache dir");
        }
        File file = new File(dir, name);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        }
        return file;
    }

    private static String joinText(String text, String url) {
        if (text == null || text.isEmpty()) return url;
        if (url == null || url.isEmpty() || text.contains(url)) return text;
        return text + "\n" + url;
    }

    static String safeName(String name) {
        String clean = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (clean.isEmpty() || clean.startsWith(".")) clean = "qr-code" + clean;
        return clean.length() > 120 ? clean.substring(clean.length() - 120) : clean;
    }

    static String mimeFor(String name, String given) {
        if (given != null && !given.isEmpty() && !"application/octet-stream".equals(given)) return given;
        int dot = name.lastIndexOf('.');
        String fromExt = dot >= 0 ? MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substring(dot + 1).toLowerCase()) : null;
        return fromExt != null ? fromExt : "application/octet-stream";
    }

    private static File uniqueFile(File dir, String name) {
        File file = new File(dir, name);
        int dot = name.lastIndexOf('.');
        String base = dot > 0 ? name.substring(0, dot) : name;
        String ext = dot > 0 ? name.substring(dot) : "";
        for (int i = 1; file.exists(); i++) file = new File(dir, base + " (" + i + ")" + ext);
        return file;
    }

    private void toast(String message) {
        getActivity().runOnUiThread(() -> Toast.makeText(getContext(), message, Toast.LENGTH_SHORT).show());
    }
}
