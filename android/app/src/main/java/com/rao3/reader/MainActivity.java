package com.rao3.reader;

import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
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
        webView.post(() -> applyEdgeGestureExclusion(webView));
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
