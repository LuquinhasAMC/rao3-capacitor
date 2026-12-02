package com.rao3.reader;

import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Grava o backup do app como arquivo .json de verdade na pasta Downloads.
 *
 * Por que existe: o compartilhamento do sistema manda o backup como texto,
 * o que não gera arquivo nenhum. Aqui o Android grava o .json pelo
 * MediaStore (API 29+), sem precisar de permissão de armazenamento.
 */
@CapacitorPlugin(name = "BackupFile")
public class BackupFilePlugin extends Plugin {

    @PluginMethod
    public void saveToDownloads(final PluginCall call) {
        final String fileName = call.getString("fileName", "read-ao3-backup.json");
        final String data = call.getString("data");
        if (data == null) {
            call.reject("NO_DATA", "Conteúdo ausente");
            return;
        }
        try {
            String path = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                    ? writeWithMediaStore(fileName, data)
                    : writeLegacy(fileName, data);
            JSObject ret = new JSObject();
            ret.put("path", path);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("WRITE_FAILED",
                    e.getMessage() != null ? e.getMessage() : "Falha ao salvar o arquivo");
        }
    }

    private String writeWithMediaStore(String fileName, String data) throws Exception {
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
        values.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        // Fica pendente até o conteúdo terminar de ser escrito.
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);

        Uri uri = getContext().getContentResolver()
                .insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new Exception("Pasta Downloads indisponível");

        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri)) {
            if (out == null) throw new Exception("Não foi possível abrir o arquivo");
            out.write(data.getBytes(StandardCharsets.UTF_8));
            out.flush();
        }

        values.clear();
        values.put(MediaStore.MediaColumns.IS_PENDING, 0);
        getContext().getContentResolver().update(uri, values, null, null);
        return "Download/" + fileName;
    }

    /**
     * Android 9 e anteriores: escrever no Downloads público exige permissão de
     * armazenamento. Sem ela, cai para a pasta do app (visível por USB).
     */
    private String writeLegacy(String fileName, String data) throws Exception {
        File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
        if (dir != null && (dir.exists() || dir.mkdirs()) && dir.canWrite()) {
            writeFile(new File(dir, fileName), data);
            return "Download/" + fileName;
        }
        File fallback = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (fallback == null) fallback = getContext().getFilesDir();
        File file = new File(fallback, fileName);
        writeFile(file, data);
        return file.getAbsolutePath();
    }

    private void writeFile(File file, String data) throws Exception {
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(data.getBytes(StandardCharsets.UTF_8));
        }
    }
}
