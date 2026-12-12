package kr.donghaeng.battlechess;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** Serves bundled assets over a virtual HTTPS origin for offline WebView execution. */
final class AssetServer {
    static final String HOST = "battlechess.local";
    static final String ORIGIN = "https://" + HOST;
    static final String START_URL = ORIGIN + "/index.html";

    private final AssetManager assets;

    AssetServer(AssetManager assets) {
        this.assets = assets;
    }

    boolean allows(Uri uri) {
        return uri != null
                && "https".equalsIgnoreCase(uri.getScheme())
                && HOST.equalsIgnoreCase(uri.getHost());
    }

    WebResourceResponse intercept(WebResourceRequest request) {
        return intercept(request == null ? null : request.getUrl());
    }

    WebResourceResponse intercept(Uri uri) {
        if (!allows(uri)) {
            return empty(403, "Forbidden");
        }
        String path = uri.getPath();
        if (path == null || path.isEmpty() || "/".equals(path)) {
            path = "/index.html";
        }
        if (path.contains("..") || path.contains("\\")) {
            return empty(400, "Bad Request");
        }
        String assetPath = "www" + path;
        try {
            InputStream stream = assets.open(assetPath);
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            headers.put("Access-Control-Allow-Origin", ORIGIN);
            return new WebResourceResponse(mimeType(assetPath), encoding(assetPath), 200, "OK", headers, stream);
        } catch (IOException ignored) {
            return empty(404, "Not Found");
        }
    }

    private static String mimeType(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "text/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".wasm")) return "application/wasm";
        return "application/octet-stream";
    }

    private static String encoding(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html") || lower.endsWith(".js") || lower.endsWith(".mjs")
                || lower.endsWith(".css") || lower.endsWith(".svg") || lower.endsWith(".json")) {
            return "UTF-8";
        }
        return null;
    }

    private static WebResourceResponse empty(int status, String reason) {
        return new WebResourceResponse(
                "text/plain",
                "UTF-8",
                status,
                reason,
                null,
                new ByteArrayInputStream(new byte[0])
        );
    }
}
