package app.lovable.posefit;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "NativePdfDownloader")
public class NativePdfDownloaderPlugin extends Plugin {

    @PluginMethod
    public void downloadPdf(PluginCall call) {
        String fileName = call.getString("fileName");
        String base64Data = call.getString("base64Data");

        if (fileName == null || base64Data == null) {
            call.reject("Missing fileName or base64Data");
            return;
        }

        try {
            byte[] pdfBytes = Base64.decode(base64Data, Base64.DEFAULT);
            Context context = getContext();
            Uri fileUri = null;
            String savedPath = "Downloads/" + fileName;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = context.getContentResolver();
                ContentValues contentValues = new ContentValues();
                contentValues.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
                contentValues.put(MediaStore.MediaColumns.MIME_TYPE, "application/pdf");
                contentValues.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);

                Uri collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
                fileUri = resolver.insert(collection, contentValues);

                if (fileUri != null) {
                    try (OutputStream outputStream = resolver.openOutputStream(fileUri)) {
                        if (outputStream != null) {
                            outputStream.write(pdfBytes);
                            outputStream.flush();
                        }
                    }
                }
            } else {
                File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                if (!downloadsDir.exists()) {
                    downloadsDir.mkdirs();
                }
                File file = new File(downloadsDir, fileName);
                try (FileOutputStream fos = new FileOutputStream(file)) {
                    fos.write(pdfBytes);
                    fos.flush();
                }
                fileUri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
                savedPath = file.getAbsolutePath();
            }

            // Also open the PDF viewer so the user immediately sees the report
            if (fileUri != null) {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW);
                    intent.setDataAndType(fileUri, "application/pdf");
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    context.startActivity(intent);
                } catch (Exception ignored) {
                    // It's okay if no dedicated PDF viewer is installed, the file is saved to Downloads
                }
            }

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("path", savedPath);
            call.resolve(ret);

        } catch (Exception e) {
            call.reject("Failed to save PDF to Downloads: " + e.getMessage(), e);
        }
    }
}
