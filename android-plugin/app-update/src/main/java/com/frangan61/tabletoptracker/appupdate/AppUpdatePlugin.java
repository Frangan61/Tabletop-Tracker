package com.frangan61.tabletoptracker.appupdate;

import android.content.Intent;
import android.net.Uri;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;

/**
 * Télécharge un APK en arrière-plan puis ouvre l'installateur système (ACTION_VIEW + FileProvider).
 * L'utilisateur doit avoir autorisé « Installer des applications inconnues » pour cette app
 * (Réglages Android → Applications spéciales → Installer des apps inconnues) — demandé une seule fois.
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        final String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("url https requise");
            return;
        }
        new Thread(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), "updates");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("cache indisponible");
                File apk = new File(dir, "update.apk");
                long total = 0;
                try (InputStream in = new URL(url).openStream(); OutputStream out = new FileOutputStream(apk)) {
                    byte[] buf = new byte[8192];
                    int n;
                    while ((n = in.read(buf)) > 0) { out.write(buf, 0, n); total += n; }
                }
                if (total < 100000) throw new Exception("APK trop petit (" + total + " octets) — téléchargement incomplet ?");
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(uri, "application/vnd.android.package-archive");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("bytes", total);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("échec téléchargement/installation: " + e.getMessage());
            }
        }).start();
    }
}
