package com.rao3.reader;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.nl.translate.TranslateRemoteModel;

/**
 * Baixa modelos de tradução do ML Kit sem exigir Wi-Fi.
 *
 * O plugin @capacitor-mlkit/translation usa DownloadConditions.requireWifi(),
 * então o download falha quando o aparelho está em dados móveis (no iOS o
 * mesmo plugin já permite conexão celular). Este plugin local repete o
 * download com as condições padrão do ML Kit, que aceitam qualquer rede.
 */
@CapacitorPlugin(name = "TranslationDownload")
public class TranslationDownloadPlugin extends Plugin {

    @PluginMethod
    public void downloadModel(PluginCall call) {
        String language = call.getString("language");
        if (language == null) {
            call.reject("language must be provided.");
            return;
        }
        TranslateRemoteModel model = new TranslateRemoteModel.Builder(language).build();
        DownloadConditions conditions = new DownloadConditions.Builder().build();
        RemoteModelManager.getInstance()
            .download(model, conditions)
            .addOnSuccessListener(result -> call.resolve())
            .addOnFailureListener(exception -> {
                String message = exception.getMessage();
                call.reject(message != null ? message : "Download failed.", exception);
            });
    }
}
