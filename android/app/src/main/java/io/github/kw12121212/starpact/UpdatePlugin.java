package io.github.kw12121212.starpact;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.MalformedURLException;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 应用内更新的原生部分（Android）。
 *
 * WebView 里的 JS 不直接请求 Release 资产（没有 CORS），下载只在这里做：
 * - 只连 HTTPS，且主机在白名单内（github.com 及其 Release 资产的跳转目标）；重定向最多 {@link #MAX_REDIRECTS} 跳，每一跳都重新校验；
 * - 边下载边算 SHA-256，与调用方给的期望值不一致就删除文件并报 HASH_MISMATCH；
 * - 安装只交给系统安装器（FileProvider + ACTION_VIEW），由用户在系统弹窗里确认；本插件不会静默安装。
 * 所有失败都以稳定错误码 reject（与共享层 update-error-codes 同一套），这里不拼用户可见句子。
 */
@CapacitorPlugin(name = "UpdatePlugin")
public class UpdatePlugin extends Plugin {
    /** 允许连接的主机（GitHub Release 资产会从 github.com 跳转到这两个对象存储域） */
    static final String[] ALLOWED_HOSTS = { "github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com" };
    static final int MAX_REDIRECTS = 5;
    /** SHA256SUMS.txt 这类小文本的上限 */
    static final long MAX_TEXT_BYTES = 64L * 1024;
    /** 安装包的上限（远大于实际 APK 体积，只用于拦截异常响应） */
    static final long MAX_APK_BYTES = 256L * 1024 * 1024;
    static final int CONNECT_TIMEOUT_MS = 15_000;
    static final int READ_TIMEOUT_MS = 60_000;
    static final String RELEASE_PAGE_PREFIX = "https://github.com/kw12121212/starpact/releases";
    static final String EVENT_DOWNLOAD_PROGRESS = "downloadProgress";
    private static final int PROGRESS_INTERVAL_MS = 250;

    /** Capacitor 在共享线程上调用插件方法，联网与写盘放到这里，不阻塞其它插件 */
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean downloading = new AtomicBoolean(false);
    /** 最近一次校验通过的安装包；只有它才能交给系统安装器 */
    private volatile File pendingPackage;

    // ---------- 对 JS 暴露的方法 ----------

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        try {
            PackageInfo info = packageInfo();
            JSObject ret = new JSObject();
            ret.put("versionName", info.versionName == null ? "" : info.versionName);
            ret.put(
                "versionCode",
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? info.getLongVersionCode() : (long) info.versionCode
            );
            call.resolve(ret);
        } catch (PackageManager.NameNotFoundException e) {
            call.reject("package not found", "INVALID_RESPONSE");
        }
    }

    /**
     * 取一份小文本（用于 SHA256SUMS.txt）。参数：url、accept、maxBytes（不超过 {@link #MAX_TEXT_BYTES}）、可选 sha256。
     * 成功返回 { status, text, sha256 }。
     */
    @PluginMethod
    public void fetchText(PluginCall call) {
        final String url = call.getString("url");
        final String accept = call.getString("accept");
        final String expectedSha256 = call.getString("sha256");
        final long maxBytes = clampTextMaxBytes(call.getLong("maxBytes"));
        if (!isAllowedDownloadUrl(url)) {
            call.reject("url not allowed", "INVALID_URL");
            return;
        }
        if (expectedSha256 != null && normalizeSha256(expectedSha256) == null) {
            call.reject("sha256 must be 64 hex digits", "INVALID_URL");
            return;
        }
        worker.execute(
            () -> {
                try {
                    HttpURLConnection conn = open(url, accept != null ? accept : "application/octet-stream");
                    try {
                        MessageDigest md = sha256();
                        byte[] body = readBody(conn, maxBytes, md);
                        String actual = hex(md.digest());
                        if (expectedSha256 != null && !actual.equals(normalizeSha256(expectedSha256))) {
                            throw new UpdateException("sha256 mismatch", "HASH_MISMATCH");
                        }
                        JSObject ret = new JSObject();
                        ret.put("status", conn.getResponseCode());
                        ret.put("text", new String(body, StandardCharsets.UTF_8));
                        ret.put("sha256", actual);
                        resolve(call, ret);
                    } finally {
                        conn.disconnect();
                    }
                } catch (Exception e) {
                    reject(call, e);
                }
            }
        );
    }

    /**
     * 下载安装包到缓存目录。参数：url、sha256（必需，64 位十六进制）、fileName（缓存文件名）。
     * 边写边算 SHA-256，过程中发 downloadProgress 事件（percent / bytes / total）；成功返回 { fileName, size, sha256 }。
     */
    @PluginMethod
    public void downloadApk(PluginCall call) {
        final String url = call.getString("url");
        final String sha256 = normalizeSha256(call.getString("sha256"));
        final String fileName = call.getString("fileName");
        if (!isAllowedDownloadUrl(url)) {
            call.reject("url not allowed", "INVALID_URL");
            return;
        }
        if (sha256 == null) {
            call.reject("sha256 must be 64 hex digits", "INVALID_URL");
            return;
        }
        if (!isSafeFileName(fileName)) {
            call.reject("fileName not allowed", "INVALID_URL");
            return;
        }
        if (!downloading.compareAndSet(false, true)) {
            call.reject("a download is already in progress", "DOWNLOAD_FAILED");
            return;
        }
        worker.execute(
            () -> {
                File cacheDir = getContext().getCacheDir();
                File tmp = new File(cacheDir, fileName + ".part");
                File target = new File(cacheDir, fileName);
                try {
                    HttpURLConnection conn = open(url, "application/octet-stream");
                    try {
                        MessageDigest md = sha256();
                        long total = conn.getContentLengthLong();
                        if (total > MAX_APK_BYTES) {
                            throw new UpdateException("size exceeded", "SIZE_EXCEEDED");
                        }
                        long done = 0;
                        long lastEmit = 0;
                        try (InputStream in = conn.getInputStream(); FileOutputStream out = new FileOutputStream(tmp)) {
                            byte[] buf = new byte[64 * 1024];
                            int n;
                            while ((n = in.read(buf)) != -1) {
                                md.update(buf, 0, n);
                                out.write(buf, 0, n);
                                done += n;
                                if (done > MAX_APK_BYTES) {
                                    throw new UpdateException("size exceeded", "SIZE_EXCEEDED");
                                }
                                long now = SystemClock.elapsedRealtime();
                                if (now - lastEmit >= PROGRESS_INTERVAL_MS) {
                                    lastEmit = now;
                                    emitProgress(done, total);
                                }
                            }
                        }
                        if (total >= 0 && done != total) {
                            throw new UpdateException("truncated download", "DOWNLOAD_FAILED");
                        }
                        String actual = hex(md.digest());
                        if (!actual.equals(sha256)) {
                            // 校验不符：文件绝不保留，更不会交给安装器
                            tmp.delete();
                            reject(call, new UpdateException("sha256 mismatch", "HASH_MISMATCH"));
                            return;
                        }
                        if (target.exists() && !target.delete()) {
                            throw new IOException("cannot replace the old package");
                        }
                        if (!tmp.renameTo(target)) {
                            throw new IOException("cannot move the package into place");
                        }
                        pendingPackage = target;
                        JSObject ret = new JSObject();
                        ret.put("fileName", fileName);
                        ret.put("size", done);
                        ret.put("sha256", actual);
                        resolve(call, ret);
                    } finally {
                        conn.disconnect();
                    }
                } catch (Exception e) {
                    tmp.delete();
                    reject(call, e);
                } finally {
                    downloading.set(false);
                }
            }
        );
    }

    /**
     * 把最近一次校验通过的安装包交给系统安装器（用户在系统弹窗里确认）。
     * 还没有「安装未知应用」授权时，先打开系统的授权页并返回 { status: "permission-required" }；已交给安装器返回 { status: "started" }。
     */
    @PluginMethod
    public void installApk(PluginCall call) {
        onMain(
            () -> {
                File file = pendingPackage;
                if (file == null || !file.isFile()) {
                    call.reject("no verified update package", "DOWNLOAD_FAILED");
                    return;
                }
                if (!getContext().getPackageManager().canRequestPackageInstalls()) {
                    Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
                    try {
                        getActivity().startActivity(settings);
                    } catch (ActivityNotFoundException e) {
                        call.reject("cannot open the unknown sources settings", "PERMISSION_REQUIRED");
                        return;
                    }
                    JSObject ret = new JSObject();
                    ret.put("status", "permission-required");
                    call.resolve(ret);
                    return;
                }
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(uri, "application/vnd.android.package-archive");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try {
                    getActivity().startActivity(intent);
                } catch (Exception e) {
                    call.reject("cannot start the package installer", "INSTALL_FAILED");
                    return;
                }
                JSObject ret = new JSObject();
                ret.put("status", "started");
                call.resolve(ret);
            }
        );
    }

    /** 用系统浏览器打开发布页；只接受本仓库的 GitHub Release 页地址 */
    @PluginMethod
    public void openReleasePage(PluginCall call) {
        final String url = call.getString("url");
        if (!isReleasePageUrl(url)) {
            call.reject("url not allowed", "INVALID_URL");
            return;
        }
        onMain(
            () -> {
                try {
                    getActivity().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (ActivityNotFoundException e) {
                    call.reject("no browser available", "UNSUPPORTED");
                    return;
                }
                JSObject ret = new JSObject();
                ret.put("opened", true);
                call.resolve(ret);
            }
        );
    }

    @Override
    protected void handleOnDestroy() {
        worker.shutdownNow();
    }

    // ---------- 纯函数：地址、哈希与文件名校验（不依赖 Android 运行时） ----------

    /** 只接受 HTTPS、默认或 443 端口、白名单主机、不带用户信息的地址 */
    static boolean isAllowedDownloadUrl(@Nullable String value) {
        if (value == null) {
            return false;
        }
        try {
            URL url = new URL(value);
            if (!"https".equals(url.getProtocol()) || url.getUserInfo() != null) {
                return false;
            }
            if (url.getPort() != -1 && url.getPort() != 443) {
                return false;
            }
            String host = url.getHost().toLowerCase(Locale.ROOT);
            for (String allowed : ALLOWED_HOSTS) {
                if (allowed.equals(host)) {
                    return true;
                }
            }
            return false;
        } catch (MalformedURLException e) {
            return false;
        }
    }

    /** 本仓库的 GitHub Release 页：/releases、/releases/、/releases/latest，或 /releases/tag/ 加一个不含斜杠的标签 */
    static boolean isReleasePageUrl(@Nullable String value) {
        if (value == null) {
            return false;
        }
        try {
            URL url = new URL(value);
            if (!"https".equals(url.getProtocol()) || url.getUserInfo() != null || !"github.com".equalsIgnoreCase(url.getHost())) {
                return false;
            }
            if (url.getPort() != -1 && url.getPort() != 443 || url.getQuery() != null || url.getRef() != null) {
                return false;
            }
            String path = url.getPath();
            if (!path.startsWith("/kw12121212/starpact/releases")) {
                return false;
            }
            String rest = path.substring("/kw12121212/starpact/releases".length());
            return rest.isEmpty() || "/".equals(rest) || "/latest".equals(rest) || (rest.startsWith("/tag/") && rest.length() > 5 && !rest.substring(5).contains("/"));
        } catch (MalformedURLException e) {
            return false;
        }
    }

    /** 64 位十六进制（允许冒号分隔、大小写混排）→ 小写十六进制；其它一律视为非法 */
    static String normalizeSha256(@Nullable String value) {
        if (value == null) {
            return null;
        }
        String hex = value.replace(":", "").toLowerCase(Locale.ROOT);
        return hex.length() == 64 && hex.matches("[0-9a-f]{64}") ? hex : null;
    }

    /** 缓存文件名：字母数字加 . _ -，以字母数字开头（不允许路径分隔符与隐藏文件） */
    static boolean isSafeFileName(@Nullable String value) {
        return value != null && value.length() <= 128 && value.matches("[A-Za-z0-9][A-Za-z0-9._-]*");
    }

    static long clampTextMaxBytes(@Nullable Long value) {
        if (value == null || value < 1024) {
            return 1024;
        }
        return Math.min(value, MAX_TEXT_BYTES);
    }

    /** HTTP 状态 → 稳定错误码（与共享层一致）：403/429 限流，5xx 网络/服务错误，其余非法响应 */
    static String httpStatusToCode(int status) {
        if (status == 403 || status == 429) {
            return "RATE_LIMITED";
        }
        if (status >= 500) {
            return "NETWORK_ERROR";
        }
        return "INVALID_RESPONSE";
    }

    // ---------- 内部实现 ----------

    /** 带稳定错误码的失败 */
    static final class UpdateException extends Exception {
        final String code;

        UpdateException(String message, String code) {
            super(message);
            this.code = code;
        }
    }

    /** 打开下载连接：手动跟随至多 MAX_REDIRECTS 跳重定向，每一跳都必须仍是白名单主机的 HTTPS 地址 */
    private HttpURLConnection open(@NonNull String initialUrl, @NonNull String accept) throws IOException, UpdateException {
        String current = initialUrl;
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            if (!isAllowedDownloadUrl(current)) {
                throw new UpdateException("url not allowed: " + current, "INVALID_URL");
            }
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
            conn.setReadTimeout(READ_TIMEOUT_MS);
            conn.setRequestProperty("Accept", accept);
            conn.setRequestProperty("User-Agent", "Starpact-Updater/" + appVersionName());
            int status = conn.getResponseCode();
            if (status >= 300 && status < 400) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || hop == MAX_REDIRECTS) {
                    throw new UpdateException("too many redirects", "INVALID_URL");
                }
                current = new URL(new URL(current), location).toString();
                continue;
            }
            if (status < 200 || status >= 300) {
                conn.disconnect();
                throw new UpdateException("http status " + status, httpStatusToCode(status));
            }
            return conn;
        }
        throw new UpdateException("too many redirects", "INVALID_URL");
    }

    /** 把响应体读入内存，边读边算 SHA-256；声明长度或实际长度超过上限即中断 */
    private static byte[] readBody(HttpURLConnection conn, long maxBytes, MessageDigest md) throws IOException, UpdateException {
        if (conn.getContentLengthLong() > maxBytes) {
            throw new UpdateException("size exceeded", "SIZE_EXCEEDED");
        }
        try (InputStream in = conn.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) {
                if (out.size() + n > maxBytes) {
                    throw new UpdateException("size exceeded", "SIZE_EXCEEDED");
                }
                md.update(buf, 0, n);
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        }
    }

    private void emitProgress(long bytes, long total) {
        final int percent = total > 0 ? (int) Math.min(99, bytes * 100 / total) : 0;
        final JSObject data = new JSObject();
        data.put("percent", percent);
        data.put("bytes", bytes);
        data.put("total", total);
        onMain(() -> notifyListeners(EVENT_DOWNLOAD_PROGRESS, data));
    }

    /** 结果与事件都回到主线程再发：WebView 的消息通道不保证跨线程安全 */
    private void onMain(Runnable runnable) {
        getActivity().runOnUiThread(runnable);
    }

    private void resolve(PluginCall call, JSObject data) {
        onMain(() -> call.resolve(data));
    }

    private void reject(PluginCall call, Exception e) {
        final String message = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
        onMain(() -> call.reject(message, errorCode(e)));
    }

    /** 异常 → 稳定错误码：超时、网络、带码的业务失败，其余按下载失败 */
    static String errorCode(Exception e) {
        if (e instanceof UpdateException) {
            return ((UpdateException) e).code;
        }
        if (e instanceof SocketTimeoutException) {
            return "TIMEOUT";
        }
        if (e instanceof IOException) {
            return "NETWORK_ERROR";
        }
        return "DOWNLOAD_FAILED";
    }

    @SuppressWarnings("deprecation")
    private PackageInfo packageInfo() throws PackageManager.NameNotFoundException {
        PackageManager pm = getContext().getPackageManager();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return pm.getPackageInfo(getContext().getPackageName(), PackageManager.PackageInfoFlags.of(0));
        }
        return pm.getPackageInfo(getContext().getPackageName(), 0);
    }

    private String appVersionName() {
        try {
            String name = packageInfo().versionName;
            return name == null ? "dev" : name;
        } catch (PackageManager.NameNotFoundException e) {
            return "dev";
        }
    }

    private static MessageDigest sha256() throws NoSuchAlgorithmException {
        return MessageDigest.getInstance("SHA-256");
    }

    private static String hex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format(Locale.ROOT, "%02x", b));
        }
        return sb.toString();
    }
}
