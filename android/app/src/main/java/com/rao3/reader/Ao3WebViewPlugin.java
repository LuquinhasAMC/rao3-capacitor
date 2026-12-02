package com.rao3.reader;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.appcompat.app.AlertDialog;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.util.UUID;

/**
 * Busca páginas do AO3 numa WebView real (esquema inspirado no CO3).
 *
 * Por que existe: o AO3 usa proteção anti-robôs (Cloudflare) que bloqueia
 * requisições automatizadas dependendo da rede/IP. Uma WebView de verdade
 * tem fingerprint de navegador, executa o JS do desafio e guarda cookies,
 * então passa onde o HTTP direto é barrado.
 *
 * Fluxo:
 * - WebView oculta carrega a URL e extrai o HTML via ponte JS;
 * - se a página for um desafio interativo, a mesma WebView é exibida num
 *   diálogo para o usuário resolver e tocar em "Concluir";
 * - Seriais: uma busca por vez (a fila com rate-limit já serializa no TS).
 */
@CapacitorPlugin(name = "Ao3WebView")
public class Ao3WebViewPlugin extends Plugin {

    private WebView webView;
    private PluginCall pendingCall;
    private String pendingNonce;
    private String pendingUrl;
    private Integer pendingHttpError;
    private int challengeTries;
    private AlertDialog solveDialog;
    private final Handler handler = new Handler(Looper.getMainLooper());

    @PluginMethod
    public void fetch(final PluginCall call) {
        final String url = call.getString("url");
        final int timeoutMs = call.getInt("timeoutMs", 45000);
        if (url == null || url.isEmpty()) {
            call.reject("NO_URL", "URL ausente");
            return;
        }
        final Activity activity = getActivity();
        if (activity == null) {
            call.reject("NO_ACTIVITY", "Activity indisponível");
            return;
        }
        activity.runOnUiThread(() -> doFetch(call, url, timeoutMs));
    }

    /** Cancela a busca em andamento (tela fechada): para a WebView e rejeita. */
    @PluginMethod
    public void cancel(final PluginCall call) {
        final Activity activity = getActivity();
        if (activity == null) {
            call.reject("NO_ACTIVITY", "Activity indisponível");
            return;
        }
        activity.runOnUiThread(() -> {
            if (webView != null) {
                try { webView.stopLoading(); } catch (Exception ignored) {}
            }
            if (pendingCall != null) {
                fail("CANCELLED", "cancelled");
            }
            call.resolve();
        });
    }

    private void doFetch(PluginCall call, String url, int timeoutMs) {        if (pendingCall != null) {
            call.reject("BUSY", "Já existe uma busca em andamento");
            return;
        }
        ensureWebView();
        pendingCall = call;
        pendingNonce = UUID.randomUUID().toString();
        pendingUrl = url;
        pendingHttpError = null;
        challengeTries = 0;

        handler.postDelayed(() -> {
            if (pendingCall == call) {
                fail("TIMEOUT", "A página do AO3 demorou demais para carregar");
            }
        }, timeoutMs);

        webView.loadUrl(url);
    }

    private void ensureWebView() {
        if (webView != null) return;
        webView = new WebView(getContext());
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setLoadsImagesAutomatically(false);
        s.setBlockNetworkImage(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        // UA padrão (Chrome real): essencial para passar na proteção anti-robôs.
        webView.addJavascriptInterface(new Bridge(), "Ao3Bridge");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return false; // redirects do desafio continuam na mesma WebView
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (pendingCall == null || !urlStartsWithPending(url)) return;
                final Integer httpError = pendingHttpError;
                pendingHttpError = null;
                if (httpError != null && httpError != 403 && httpError != 503) {
                    fail("HTTP_ERROR", "Falha HTTP " + httpError);
                    return;
                }
                // 403/503 podem ser só o interstitial do desafio: extrai e decide.
                handler.postDelayed(() -> {
                    if (pendingCall != null) injectExtractor();
                }, 350);
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, android.webkit.WebResourceResponse errorResponse) {
                if (request != null && request.isForMainFrame() && pendingCall != null) {
                    pendingHttpError = errorResponse != null ? errorResponse.getStatusCode() : 0;
                }
            }

            @SuppressWarnings("deprecation")
            @Override
            public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                if (pendingCall != null && urlStartsWithPending(failingUrl)) {
                    fail("NETWORK_ERROR", description != null ? description : "Erro de rede");
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame() && pendingCall != null) {
                    CharSequence desc = error != null ? error.getDescription() : null;
                    fail("NETWORK_ERROR", desc != null ? desc.toString() : "Erro de rede");
                }
            }
        });
    }

    private boolean urlStartsWithPending(String url) {
        return pendingUrl != null && url != null && url.startsWith(pendingUrl.split("\\?")[0]);
    }

    private void injectExtractor() {
        if (webView == null || pendingNonce == null) return;
        String js = "(function(){try{"
                + "var n=" + JSONObject.quote(pendingNonce) + ";"
                + "function post(t){var s=String(t);var total=Math.max(1,Math.ceil(s.length/200000));"
                + "for(var i=0;i<total;i++){window.Ao3Bridge.postChunk(n,i,total,s.slice(i*200000,(i+1)*200000));}}"
                + "var found=(typeof window._cf_chl_opt!=='undefined')"
                + "||!!document.querySelector('script[src*=\"cdn-cgi/challenge-platform\"]')"
                + "||!!document.querySelector('script[src*=\"challenges.cloudflare.com\"]');"
                + "if(found){post(JSON.stringify({type:'challenge'}));return;}"
                + "post(JSON.stringify({type:'success',body:document.documentElement.outerHTML}));"
                + "}catch(e){try{window.Ao3Bridge.postChunk(" + JSONObject.quote(pendingNonce) + ",0,1,JSON.stringify({type:'error',error:String(e)}));}catch(_){}}}())";
        webView.evaluateJavascript(js, null);
    }

    // Remonta as fatias (strings gigantes estouram o Binder se vão inteiras).
    private StringBuilder chunkBuf;
    private int chunkTotal = -1;
    private int chunkGot = 0;

    private class Bridge {
        @JavascriptInterface
        public void postChunk(String nonce, int index, int total, String chunk) {
            final Activity activity = getActivity();
            if (activity == null) {
                fail("NO_ACTIVITY", "Activity indisponível");
                return;
            }
            activity.runOnUiThread(() -> handleChunk(nonce, index, total, chunk));
        }
    }

    private void handleChunk(String nonce, int index, int total, String chunk) {
        if (pendingCall == null || nonce == null || !nonce.equals(pendingNonce)) return;
        if (total <= 0 || index < 0 || index >= total) return;
        if (chunkBuf == null || index == 0) {
            chunkBuf = new StringBuilder();
            chunkGot = 0;
            chunkTotal = total;
        }
        if (total != chunkTotal) return;
        if (chunk != null) chunkBuf.append(chunk);
        chunkGot++;
        if (chunkGot >= chunkTotal) {
            String json = chunkBuf.toString();
            chunkBuf = null;
            chunkTotal = -1;
            chunkGot = 0;
            handleResult(nonce, json);
        }
    }

    private void handleResult(String nonce, String json) {
        if (pendingCall == null || nonce == null || !nonce.equals(pendingNonce)) return; // nonce errado: ignora
        try {
            JSONObject data = new JSONObject(json);
            String type = data.optString("type", "");
            if ("success".equals(type)) {
                String html = data.optString("body", "");
                if (html.contains("<")) {
                    resolve(html);
                } else {
                    fail("EMPTY", "A página voltou vazia");
                }
            } else if ("challenge".equals(type)) {
                // Desafios gerenciados costumam se resolver sozinhos em poucos
                // segundos: tenta de novo silenciosamente antes de incomodar
                // o usuário com o diálogo de verificação manual.
                if (challengeTries < 3) {
                    challengeTries++;
                    handler.postDelayed(() -> {
                        if (pendingCall != null) injectExtractor();
                    }, 2500);
                } else {
                    showSolveDialog();
                }
            } else {
                fail("EXTRACT_ERROR", data.optString("error", "Falha ao extrair a página"));
            }
        } catch (Exception e) {
            fail("EXTRACT_ERROR", "Falha ao extrair a página");
        }
    }

    private void showSolveDialog() {
        final Activity activity = getActivity();
        if (activity == null || pendingCall == null) {
            fail("NO_ACTIVITY", "Activity indisponível");
            return;
        }
        if (solveDialog != null && solveDialog.isShowing()) return;
        if (webView.getParent() instanceof ViewGroup) {
            ((ViewGroup) webView.getParent()).removeView(webView);
        }
        FrameLayout container = new FrameLayout(activity);
        int heightPx = (int) TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, 520, activity.getResources().getDisplayMetrics());
        container.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, heightPx));
        solveDialog = new AlertDialog.Builder(activity)
                .setTitle("Verificação do AO3")
                .setMessage("O AO3 pediu uma verificação anti-robôs. Resolva na tela e toque em Concluir.")
                .setView(container)
                .setPositiveButton("Concluir", (d, w) -> injectExtractor())
                .setNegativeButton("Cancelar", (d, w) -> fail("CF_CHALLENGE", "Verificação não concluída"))
                .setOnCancelListener(d -> fail("CF_CHALLENGE", "Verificação não concluída"))
                .create();
        solveDialog.show();
    }

    private void resolve(String html) {
        PluginCall call = pendingCall;
        dismissDialog();
        clearPending();
        if (call == null) return;
        try {
            JSObject ret = new JSObject();
            ret.put("html", html);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("RESOLVE_ERROR", "Falha ao devolver a página");
        }
    }

    private void fail(String code, String message) {
        PluginCall call = pendingCall;
        dismissDialog();
        clearPending();
        if (call != null) call.reject(code, message);
    }

    private void clearPending() {
        pendingCall = null;
        pendingNonce = null;
        pendingUrl = null;
        pendingHttpError = null;
        chunkBuf = null;
        chunkTotal = -1;
        chunkGot = 0;
    }

    private void dismissDialog() {
        if (solveDialog != null) {
            try { solveDialog.dismiss(); } catch (Exception ignored) {}
            solveDialog = null;
        }
        if (webView != null && webView.getParent() instanceof ViewGroup) {
            ((ViewGroup) webView.getParent()).removeView(webView);
        }
    }
}
