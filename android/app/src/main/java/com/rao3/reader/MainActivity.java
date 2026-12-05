package com.rao3.reader;

import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

import java.util.Collections;

public class MainActivity extends BridgeActivity {
    /** Mesma faixa usada pelo gesto de voltar do app (56 CSS px ≈ 56dp). */
    private static final int EDGE_DP = 56;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin local precisa ser registrado antes do bridge carregar.
        registerPlugin(Ao3WebViewPlugin.class);
        registerPlugin(BackupFilePlugin.class);
        registerPlugin(TranslationDownloadPlugin.class);
        super.onCreate(savedInstanceState);
        if (bridge == null || bridge.getWebView() == null) return;
        WebView webView = bridge.getWebView();
        // Mata o efeito "estilingue" (overscroll) da WebView: ao chegar no
        // começo/fim da rolagem, o conteúdo para seco em vez de esticar.
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        // O Android consome o arraste da borda esquerda como "voltar do
        // sistema" antes da WebView. Reserva essa faixa para o gesto próprio
        // do app (pílula + transição); o botão/gesto nativo continua ativo
        // fora dela.
        webView.addOnLayoutChangeListener((v, left, top, right, bottom, oldLeft, oldTop, oldRight, oldBottom) ->
                applyEdgeGestureExclusion(webView));
        webView.post(() -> {
            applyEdgeGestureExclusion(webView);
            requestMaxRefreshRate();
        });
    }

    /**
     * Pede a maior taxa de atualização que a tela suporta.
     *
     * Por padrão, a plataforma vota "Normal" (60 Hz) para as Views de um app
     * que não se pronuncia — o Chrome pede taxa alta e por isso as mesmas
     * animações parecem mais fluidas no navegador do que na WebView. Sem este
     * pedido, o painel de 90/120 Hz fica preso em 60 Hz no app instalado.
     *
     * preferredRefreshRate é o jeito de pedir isso pela janela, e pela
     * documentação equivale a chamar Surface.setFrameRate. A taxa só é usada
     * quando há frame novo: em repouso o sistema volta a baixar a frequência.
     */
    private void requestMaxRefreshRate() {
        Window window = getWindow();
        if (window == null) return;
        float max = 0f;
        @SuppressWarnings("deprecation")
        Display display = getWindowManager().getDefaultDisplay();
        for (Display.Mode mode : display.getSupportedModes()) {
            if (mode.getRefreshRate() > max) max = mode.getRefreshRate();
        }
        if (max <= 0f) return;
        WindowManager.LayoutParams attrs = window.getAttributes();
        if (attrs.preferredRefreshRate != max) {
            attrs.preferredRefreshRate = max;
            window.setAttributes(attrs);
        }
    }

    private void applyEdgeGestureExclusion(WebView webView) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return;
        int height = webView.getHeight();
        if (height <= 0) return;
        int edge = Math.round(EDGE_DP * getResources().getDisplayMetrics().density);
        webView.setSystemGestureExclusionRects(
                Collections.singletonList(new Rect(0, 0, edge, height))
        );
    }
}
