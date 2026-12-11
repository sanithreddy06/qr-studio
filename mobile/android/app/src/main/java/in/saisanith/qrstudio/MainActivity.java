package in.saisanith.qrstudio;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public class MainActivity extends BridgeActivity {

    private String shim;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(QRNativePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        shim = readRaw(R.raw.native_shim);
        WebView webView = bridge.getWebView();
        String origin = originOf(bridge.getServerUrl());

        // Route downloads, clipboard images and the share sheet to native code.
        // Prefer a document-start script (runs before the page on every load);
        // older WebViews get it injected when each page finishes loading.
        boolean injected = false;
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            try {
                WebViewCompat.addDocumentStartJavaScript(webView, shim, Collections.singleton(origin));
                injected = true;
            } catch (IllegalArgumentException ignored) {
                // fall through to the page-finished injection below
            }
        }
        final boolean needsLateInjection = !injected;

        bridge.setWebViewClient(
            new BridgeWebViewClient(bridge) {
                @Override
                public void onPageFinished(WebView view, String url) {
                    super.onPageFinished(view, url);
                    if (needsLateInjection && url != null && url.startsWith(origin)) {
                        view.evaluateJavascript(shim, null);
                    }
                }

                @Override
                public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
                    // A 404 or 500 from the site is a real page (with its own design and links);
                    // only network failures should show the offline screen.
                }
            }
        );

        // Back goes back through the site's history; at the first page it leaves the app.
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    WebView wv = bridge.getWebView();
                    if (wv.canGoBack()) {
                        wv.goBack();
                    } else {
                        setEnabled(false);
                        getOnBackPressedDispatcher().onBackPressed();
                        setEnabled(true);
                    }
                }
            }
        );
    }

    private static String originOf(String url) {
        Uri uri = Uri.parse(url);
        return uri.getScheme() + "://" + uri.getAuthority();
    }

    private String readRaw(int id) {
        try (InputStream in = getResources().openRawResource(id); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (IOException e) {
            return "";
        }
    }
}
