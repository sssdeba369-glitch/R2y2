package com.r2y2.workspace;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ClipDrawable;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.LayerDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.os.SystemClock;
import android.text.Editable;
import android.text.InputType;
import android.text.TextUtils;
import android.text.TextWatcher;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.SslErrorHandler;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.PopupWindow;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends Activity {
    private static final String APP_ASSET_HOST = "appassets.androidplatform.net";
    private static final String APP_START_URL = "https://" + APP_ASSET_HOST + "/index.html";
    private static final String PAGE_ONE_URL = "https://r2y2.com/sites";
    private static final String APP_VERSION = "1.0.24";
    private static final int FILE_CHOOSER_REQ = 4102;
    private boolean isGoogleAuthPending = false;
    private boolean keepAuthFallbackBannerVisible = false;
    private String lastGoogleAuthUrl = PAGE_ONE_URL;

    // Standard Chrome Android Desktop site User-Agent (matches Google Chrome on Android)
    private static final String DESKTOP_USER_AGENT =
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

    private static final String PREFS_NAME = "r2y2_browser_prefs";
    private static final String KEY_BOOKMARKS = "bookmarks_json";
    private static final String KEY_HISTORY = "history_json";
    private static final String KEY_PULL_TO_REFRESH = "pull_to_refresh";
    private static final String KEY_NAV_BOTTOM = "nav_bottom";
    private static final String KEY_PAGE_ZOOM = "page_zoom";
    private static final String KEY_NOTEPAD_TEXT = "notepad_text";
    private static final String KEY_NOTEPAD_ROWS_JSON = "notepad_rows_100_json";
    private static final String KEY_THEME_INDEX = "theme_index";
    private static final int NOTEPAD_TOTAL_ROWS = 100;

    private static final String[][] BROWSER_THEMES = new String[][]{
        {"midnight-violet", "Midnight Violet", "#080710", "#0D0B16", "#7C3AED", "#22D3EE"},
        {"obsidian-gold", "Obsidian Gold", "#0A0908", "#12100E", "#D97706", "#FACC15"},
        {"cyber-cyan", "Cyber Cyan", "#050C12", "#08141E", "#06B6D4", "#3B82F6"},
        {"emerald-matrix", "Emerald Matrix", "#05100B", "#081710", "#10B981", "#34D399"},
        {"crimson-pulse", "Crimson Pulse", "#100608", "#18090C", "#E11D48", "#FB7185"},
        {"ocean-deep", "Ocean Deep", "#060D1A", "#091326", "#2563EB", "#38BDF8"},
        {"royal-indigo", "Royal Indigo", "#09091A", "#0E0E26", "#4F46E5", "#A78BFA"},
        {"sunset-coral", "Sunset Coral", "#12090B", "#1A0D10", "#F97316", "#F43F5E"},
        {"neon-magenta", "Neon Magenta", "#100614", "#180A1F", "#D946EF", "#EC4899"},
        {"aurora-mint", "Aurora Mint", "#061113", "#0A191C", "#14B8A6", "#2DD4BF"},
        {"arctic-slate", "Arctic Slate", "#0B1117", "#111922", "#0EA5E9", "#7DD3FC"},
        {"mocha-bronze", "Mocha Bronze", "#110D0A", "#19130F", "#B45309", "#F59E0B"},
        {"forest-pine", "Forest Pine", "#08100A", "#0D1810", "#22C55E", "#84CC16"},
        {"solar-amber", "Solar Amber", "#120E04", "#1B1506", "#F59E0B", "#FB923C"},
        {"electric-blue", "Electric Blue", "#050817", "#090F26", "#3B82F6", "#6366F1"},
        {"lavender-night", "Lavender Night", "#0F0B1A", "#161126", "#9333EA", "#C084FC"},
        {"velvet-rose", "Velvet Rose", "#140810", "#1E0D18", "#F43F5E", "#E879F9"},
        {"graphite-mono", "Graphite Mono", "#0D0D0F", "#141417", "#64748B", "#CBD5E1"},
        {"volcano-red", "Volcano Red", "#120705", "#1B0B08", "#EF4444", "#F97316"},
        {"cosmic-teal", "Cosmic Teal", "#060F12", "#0A171C", "#0891B2", "#8B5CF6"},
        {"cloud-light", "Cloud Light", "#F8FAFC", "#EEF2F6", "#7C3AED", "#0EA5E9"},
        {"paper-ivory", "Paper Ivory", "#FAF7F0", "#EFE9DC", "#B45309", "#D97706"},
        {"mint-breeze", "Mint Breeze", "#F0FDF8", "#DFF7EE", "#059669", "#14B8A6"},
        {"sky-glass", "Sky Glass", "#F0F9FF", "#E0F2FE", "#0284C7", "#2563EB"},
        {"rose-quartz", "Rose Quartz", "#FFF1F4", "#FDE4EA", "#E11D48", "#EC4899"},
        {"peach-cream", "Peach Cream", "#FFF7ED", "#FFEDD5", "#EA580C", "#F59E0B"},
        {"lavender-mist", "Lavender Mist", "#F5F3FF", "#EAE5FF", "#6D28D9", "#A855F7"},
        {"sage-studio", "Sage Studio", "#F4F7F2", "#E5ECE0", "#4D7C0F", "#16A34A"},
        {"sand-dune", "Sand Dune", "#FBF6EE", "#F1E7D7", "#9A3412", "#CA8A04"},
        {"ice-silver", "Ice Silver", "#F3F4F6", "#E5E7EB", "#334155", "#0EA5E9"}
    };

    private static int tabIdSeq = 1;

    private static class NativeTab {
        final String id;
        WebView webView;
        String url;
        String title;
        boolean desktopSite;
        String openerTabId; // Parent tab that opened this child tab (e.g. cubig.club/account -> Visit YouTube)
        int savedScrollY;
        final ArrayList<String> urlHistory = new ArrayList<String>();
        int urlHistoryIndex = -1;
        boolean navigatingInternalHistory = false;
        long timerStartMs = 0L;
        int timerDurationSec = 0;
        boolean timerCompleted = false;

        NativeTab(WebView webView, String url, String title, String openerTabId) {
            this.id = "ntab_" + (tabIdSeq++);
            this.webView = webView;
            this.url = url;
            this.title = title;
            this.desktopSite = false;
            this.openerTabId = openerTabId;
            this.savedScrollY = 0;
        }
    }

    private Runnable tabTimerTickRunnable = null;

    private SharedPreferences prefs;
    private FrameLayout rootContainer;
    private FrameLayout customViewContainer;
    private WebView appWebView;
    private LinearLayout browserOverlay;
    private HorizontalScrollView tabStripScroll;
    private LinearLayout tabStripContainer;
    private LinearLayout browserToolbar;
    private Button backBtn;
    private Button fwdBtn;
    private Button goBtnRef;
    private Button tabCountBtn;
    private Button menuBtnRef;
    private EditText addressBar;
    private ProgressBar progressBar;
    private FrameLayout browserTabWrapper;
    private FrameLayout tabHost;
    private LinearLayout errorBanner;
    private TextView errorTitleTv;
    private TextView errorDetailTv;
    private LinearLayout authHintBar;
    private LinearLayout hintFinderBar;
    private EditText hintQueryInput;
    private TextView hintMatchCountTv;
    private TextView hintStatusTv;
    private TextView ptrIndicator;
    private TextView exitFullScreenChip;
    private PopupWindow activeMenuPopup;

    // Native Auto Clicker overlay state
    private FrameLayout autoClickerCrosshair;
    private LinearLayout autoClickerBar;
    private TextView autoClickerIntervalTv;
    private TextView autoClickerCountTv;
    private TextView autoClickerStartBtn;
    private boolean autoClickerPanelVisible = false;
    private boolean autoClickerRunning = false;
    private int autoClickerIntervalMs = 1000;
    private int autoClickerMaxClicks = 0;
    private int autoClickerClickCount = 0;
    private float autoClickerTargetXPct = 0.5f;
    private float autoClickerTargetYPct = 0.45f;
    private Runnable autoClickerRunnable;

    private View customVideoView;
    private WebChromeClient.CustomViewCallback customViewCallback;
    private ValueCallback<Uri[]> filePathCallback;

    private final ArrayList<NativeTab> tabs = new ArrayList<NativeTab>();
    private final ArrayList<String> mruTabIds = new ArrayList<String>();
    private final Set<String> dismissedAuthHintHosts = new HashSet<String>();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private int activeTabIndex = -1;
    private boolean pullToRefreshEnabled = true;
    private boolean navBottom = false;
    private int pageZoom = 100;
    private int themeIndex = 0;
    private boolean fullScreenMode = false;
    private boolean hintFinderOpen = false;
    private boolean ptrRefreshing = false;
    private String lastFailedUrl = "";

    @Override
    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        pullToRefreshEnabled = prefs.getBoolean(KEY_PULL_TO_REFRESH, true);
        navBottom = prefs.getBoolean(KEY_NAV_BOTTOM, false);
        pageZoom = Math.max(50, Math.min(200, prefs.getInt(KEY_PAGE_ZOOM, 100)));
        themeIndex = Math.max(0, Math.min(BROWSER_THEMES.length - 1, prefs.getInt(KEY_THEME_INDEX, 0)));

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            WebView.setWebContentsDebuggingEnabled(false);
        }

        CookieManager.getInstance().setAcceptCookie(true);

        rootContainer = new FrameLayout(this);
        rootContainer.setBackgroundColor(Color.parseColor("#080710"));

        // 1. Primary R2Y2 Workspace UI WebView (serves local bundled dist/ via https://appassets.androidplatform.net/)
        appWebView = createAppWebView();
        rootContainer.addView(appWebView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // 2. Native Chrome-like Multi-Tab Browser Overlay (top-level WebView per tab — zero iframe blocking!)
        browserOverlay = buildBrowserOverlay();
        browserOverlay.setVisibility(View.GONE);
        rootContainer.addView(browserOverlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // 3. Full-screen HTML5 video container
        customViewContainer = new FrameLayout(this);
        customViewContainer.setBackgroundColor(Color.BLACK);
        customViewContainer.setVisibility(View.GONE);
        rootContainer.addView(customViewContainer, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // 4. Exit Full-Screen floating chip
        exitFullScreenChip = new TextView(this);
        exitFullScreenChip.setText("Exit Full Screen");
        exitFullScreenChip.setTextColor(Color.WHITE);
        exitFullScreenChip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        exitFullScreenChip.setPadding(dp(14), dp(8), dp(14), dp(8));
        GradientDrawable exitBg = new GradientDrawable();
        exitBg.setCornerRadius(dp(18));
        exitBg.setColor(Color.parseColor("#CC111827"));
        exitBg.setStroke(dp(1), Color.parseColor("#55FFFFFF"));
        exitFullScreenChip.setBackground(exitBg);
        exitFullScreenChip.setVisibility(View.GONE);
        exitFullScreenChip.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                setFullScreen(false);
            }
        });
        FrameLayout.LayoutParams exitLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.TOP | Gravity.END);
        exitLp.setMargins(0, dp(14), dp(14), 0);
        rootContainer.addView(exitFullScreenChip, exitLp);

        setContentView(rootContainer);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    new android.window.OnBackInvokedCallback() {
                        @Override
                        public void onBackInvoked() {
                            handleBackNavigation(true);
                        }
                    }
            );
        }
        appWebView.loadUrl(APP_START_URL);
        handleAuthCallbackIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAuthCallbackIntent(intent);
    }

    private void handleAuthCallbackIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null) return;
        String scheme = data.getScheme() == null ? "" : data.getScheme().toLowerCase(Locale.US);
        String host = data.getHost() == null ? "" : data.getHost().toLowerCase(Locale.US);
        String path = data.getPath() == null ? "" : data.getPath();
        if (!"r2y2".equals(scheme) || !"auth".equals(host) || !path.startsWith("/callback")) {
            return;
        }
        final String callbackUrl = data.toString();
        isGoogleAuthPending = false;
        syncAndForceLoadPageOne(true);
        mainHandler.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (appWebView == null) return;
                String js = "window.dispatchEvent(new CustomEvent('r2y2:auth-callback',{detail:{url:"
                        + JSONObject.quote(callbackUrl) + "}}));";
                appWebView.evaluateJavascript(js, null);
                Toast.makeText(MainActivity.this, "Returned to R2Y2 Sites (Page 1)", Toast.LENGTH_SHORT).show();
            }
        }, 350L);
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @SuppressWarnings("deprecation")
    private WebView createAppWebView() {
        WebView wv = new WebView(this);
        wv.setBackgroundColor(Color.parseColor("#080710"));
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportMultipleWindows(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(false);
        s.setAllowFileAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setAllowContentAccess(true);
        s.setSavePassword(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);

        CookieManager.getInstance().setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            CookieManager.getInstance().setAcceptThirdPartyCookies(wv, true);
        }

        wv.addJavascriptInterface(new R2Y2AndroidBridge(), "R2Y2Android");

        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                return handleWebViewCreateWindow(resultMsg, null);
            }

            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> callback, FileChooserParams params) {
                return launchFileChooser(callback, params);
            }
        });

        wv.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) return null;
                Uri u = request.getUrl();
                if (APP_ASSET_HOST.equalsIgnoreCase(u.getHost())) {
                    return serveLocalAsset(u.getPath());
                }
                return null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) return false;
                return handleAppNavigation(request.getUrl().toString());
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleAppNavigation(url);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                view.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('r2y2:pull-to-refresh',{detail:{enabled:" + (pullToRefreshEnabled ? "true" : "false") + "}}));"
                                + "window.dispatchEvent(new CustomEvent('r2y2:nav-position',{detail:{bottom:" + (navBottom ? "true" : "false") + "}}));"
                                + "window.dispatchEvent(new CustomEvent('r2y2:page-zoom',{detail:{zoom:" + pageZoom + "}}));",
                        null
                );
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, android.net.http.SslError error) {
                // Strictly cancel untrusted certificates
                handler.cancel();
            }
        });
        return wv;
    }

    private boolean handleAppNavigation(String url) {
        if (TextUtils.isEmpty(url)) return false;
        Uri uri = Uri.parse(url);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.US);
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.US);
        if (APP_ASSET_HOST.equals(host)) {
            return false;
        }
        if ("http".equals(scheme) || "https".equals(scheme)) {
            if (isGoogleOrOAuthPopupUrl(uri)) {
                openGoogleSignInInSameFlow(url);
            } else {
                openUrlInBrowser(url, true);
            }
            return true;
        }
        return handleSpecialScheme(url);
    }

    private WebResourceResponse serveLocalAsset(String rawPath) {
        String clean = (rawPath == null || "/".equals(rawPath) || rawPath.isEmpty()) ? "/index.html" : rawPath;
        if (clean.contains("..")) {
            return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", null, null);
        }
        String assetPath = "www" + clean;
        AssetManager am = getAssets();
        try {
            InputStream is = am.open(assetPath);
            return new WebResourceResponse(guessMimeType(clean), "UTF-8", is);
        } catch (IOException e) {
            if (!clean.contains(".")) {
                try {
                    InputStream idx = am.open("www/index.html");
                    return new WebResourceResponse("text/html", "UTF-8", idx);
                } catch (IOException ignored) {}
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
        }
    }

    private String guessMimeType(String p) {
        String l = p.toLowerCase(Locale.US);
        if (l.endsWith(".html")) return "text/html";
        if (l.endsWith(".js") || l.endsWith(".mjs")) return "application/javascript";
        if (l.endsWith(".css")) return "text/css";
        if (l.endsWith(".json")) return "application/json";
        if (l.endsWith(".svg")) return "image/svg+xml";
        if (l.endsWith(".png")) return "image/png";
        if (l.endsWith(".jpg") || l.endsWith(".jpeg")) return "image/jpeg";
        if (l.endsWith(".webp")) return "image/webp";
        if (l.endsWith(".woff2")) return "font/woff2";
        if (l.endsWith(".woff")) return "font/woff";
        if (l.endsWith(".ico")) return "image/x-icon";
        if (l.endsWith(".webmanifest")) return "application/manifest+json";
        return "application/octet-stream";
    }

    private LinearLayout buildBrowserOverlay() {
        LinearLayout overlay = new LinearLayout(this);
        overlay.setOrientation(LinearLayout.VERTICAL);
        overlay.setBackgroundColor(Color.parseColor("#080710"));

        // Chrome-like Top Toolbar
        browserToolbar = new LinearLayout(this);
        browserToolbar.setOrientation(LinearLayout.HORIZONTAL);
        browserToolbar.setGravity(Gravity.CENTER_VERTICAL);
        browserToolbar.setBackgroundColor(Color.parseColor("#0F0D1B"));
        browserToolbar.setPadding(dp(4), dp(6), dp(4), dp(6));

        backBtn = makeToolbarButton("←");
        backBtn.setContentDescription("Back");
        backBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                handleBackNavigation(false);
            }
        });

        fwdBtn = makeToolbarButton("→");
        fwdBtn.setContentDescription("Forward");
        fwdBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                NativeTab active = getActiveTab();
                if (active == null || active.webView == null) return;
                if (active.webView.canGoForward()) {
                    hideErrorBanner();
                    if (active.urlHistoryIndex + 1 < active.urlHistory.size()) {
                        active.urlHistoryIndex++;
                    }
                    active.navigatingInternalHistory = true;
                    active.webView.goForward();
                } else if (active.urlHistoryIndex + 1 < active.urlHistory.size()) {
                    hideErrorBanner();
                    active.urlHistoryIndex++;
                    String fwdUrl = active.urlHistory.get(active.urlHistoryIndex);
                    if (!TextUtils.isEmpty(fwdUrl)) {
                        active.navigatingInternalHistory = true;
                        active.url = fwdUrl;
                        addressBar.setText(fwdUrl);
                        loadUrlForTab(active, fwdUrl);
                    }
                }
            }
        });

        Button refreshBtn = makeToolbarButton("↻");
        refreshBtn.setContentDescription("Refresh");
        refreshBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                NativeTab tab = getActiveTab();
                if (tab == null || tab.webView == null) return;
                hideErrorBanner();
                String current = tab.webView.getUrl();
                if (TextUtils.isEmpty(current) && !TextUtils.isEmpty(lastFailedUrl)) {
                    loadUrlForTab(tab, lastFailedUrl);
                } else if (!TextUtils.isEmpty(current)) {
                    loadUrlForTab(tab, convertUrlForDesktopSite(current, tab.desktopSite));
                } else {
                    tab.webView.reload();
                }
            }
        });

        Button homeBtn = makeToolbarButton("⌂");
        homeBtn.setContentDescription("Homepage");
        homeBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                closeBrowserOverlay();
            }
        });

        addressBar = new EditText(this);
        addressBar.setSingleLine(true);
        addressBar.setHint("Search or type URL");
        addressBar.setHintTextColor(Color.parseColor("#8E8AA8"));
        addressBar.setTextColor(Color.WHITE);
        addressBar.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        addressBar.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        addressBar.setImeOptions(EditorInfo.IME_ACTION_GO);
        addressBar.setSelectAllOnFocus(true);
        addressBar.setPadding(dp(10), dp(4), dp(10), dp(4));
        GradientDrawable addrBg = new GradientDrawable();
        addrBg.setColor(Color.parseColor("#1B1830"));
        addrBg.setCornerRadius(dp(18));
        addrBg.setStroke(dp(1), Color.parseColor("#353054"));
        addressBar.setBackground(addrBg);
        addressBar.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override
            public boolean onEditorAction(TextView v, int actionId, KeyEvent event) {
                if (actionId == EditorInfo.IME_ACTION_GO
                        || actionId == EditorInfo.IME_ACTION_DONE
                        || (event != null && event.getKeyCode() == KeyEvent.KEYCODE_ENTER && event.getAction() == KeyEvent.ACTION_DOWN)) {
                    navigateFromAddressBar();
                    return true;
                }
                return false;
            }
        });

        Button goBtn = new Button(this);
        goBtnRef = goBtn;
        goBtn.setText("Go");
        goBtn.setAllCaps(false);
        goBtn.setTextColor(Color.WHITE);
        goBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        goBtn.setPadding(dp(10), 0, dp(10), 0);
        goBtn.setMinimumWidth(0);
        goBtn.setMinWidth(0);
        goBtn.setMinimumHeight(0);
        goBtn.setMinHeight(0);
        GradientDrawable goBg = new GradientDrawable();
        goBg.setCornerRadius(dp(15));
        goBg.setColor(Color.parseColor("#7C3AED"));
        goBtn.setBackground(goBg);
        goBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                navigateFromAddressBar();
            }
        });

        tabCountBtn = new Button(this);
        tabCountBtn.setText("1");
        tabCountBtn.setAllCaps(false);
        tabCountBtn.setTextColor(Color.WHITE);
        tabCountBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        tabCountBtn.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable tabBg = new GradientDrawable();
        tabBg.setCornerRadius(dp(6));
        tabBg.setColor(Color.TRANSPARENT);
        tabBg.setStroke(dp(1), Color.parseColor("#C4B5FD"));
        tabCountBtn.setBackground(tabBg);
        tabCountBtn.setPadding(0, 0, 0, 0);
        tabCountBtn.setMinimumWidth(0);
        tabCountBtn.setMinWidth(0);
        tabCountBtn.setMinimumHeight(0);
        tabCountBtn.setMinHeight(0);
        tabCountBtn.setContentDescription("Open Tabs");
        tabCountBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showTabsDialog();
            }
        });

        Button menuBtn = makeToolbarButton("⋮");
        menuBtnRef = menuBtn;
        menuBtn.setContentDescription("Browser menu");
        menuBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showBrowserMenu(v);
            }
        });
        updateMenuButtonHighlight();

        browserToolbar.addView(backBtn, new LinearLayout.LayoutParams(dp(28), dp(34)));
        browserToolbar.addView(fwdBtn, new LinearLayout.LayoutParams(dp(28), dp(34)));
        browserToolbar.addView(refreshBtn, new LinearLayout.LayoutParams(dp(28), dp(34)));
        browserToolbar.addView(homeBtn, new LinearLayout.LayoutParams(dp(28), dp(34)));
        LinearLayout.LayoutParams addrLp = new LinearLayout.LayoutParams(0, dp(34), 1f);
        addrLp.setMargins(dp(4), 0, dp(4), 0);
        browserToolbar.addView(addressBar, addrLp);
        LinearLayout.LayoutParams goParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(30));
        goParams.setMargins(0, 0, dp(4), 0);
        browserToolbar.addView(goBtn, goParams);
        LinearLayout.LayoutParams tabParams = new LinearLayout.LayoutParams(dp(26), dp(26));
        tabParams.setMargins(0, 0, dp(2), 0);
        browserToolbar.addView(tabCountBtn, tabParams);
        browserToolbar.addView(menuBtn, new LinearLayout.LayoutParams(dp(28), dp(34)));

        // Chrome-style horizontal tab strip
        tabStripScroll = new HorizontalScrollView(this);
        tabStripScroll.setHorizontalScrollBarEnabled(false);
        tabStripScroll.setFillViewport(false);
        tabStripScroll.setBackgroundColor(Color.parseColor("#0B0915"));
        tabStripScroll.setPadding(dp(6), dp(6), dp(6), dp(2));
        tabStripContainer = new LinearLayout(this);
        tabStripContainer.setOrientation(LinearLayout.HORIZONTAL);
        tabStripContainer.setGravity(Gravity.CENTER_VERTICAL);
        tabStripScroll.addView(tabStripContainer, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // 3dp progress bar
        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressBar.setVisibility(View.GONE);

        // Hint Auto-Finder bar
        hintFinderBar = buildHintFinderBar();
        hintFinderBar.setVisibility(View.GONE);

        // Error Banner (real network/SSL errors only)
        errorBanner = buildErrorBanner();
        errorBanner.setVisibility(View.GONE);

        // WebView Container + Floating Pull-to-Refresh Circle
        browserTabWrapper = new FrameLayout(this);
        browserTabWrapper.setBackgroundColor(Color.WHITE);
        tabHost = new FrameLayout(this);
        tabHost.setBackgroundColor(Color.WHITE);
        browserTabWrapper.addView(tabHost, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        ptrIndicator = new TextView(this);
        ptrIndicator.setText("↻");
        ptrIndicator.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        ptrIndicator.setGravity(Gravity.CENTER);
        ptrIndicator.setTextColor(Color.parseColor("#0F172A"));
        GradientDrawable ptrBg = new GradientDrawable();
        ptrBg.setShape(GradientDrawable.OVAL);
        ptrBg.setColor(Color.WHITE);
        ptrBg.setStroke(dp(1), Color.parseColor("#CBD5E1"));
        ptrIndicator.setBackground(ptrBg);
        ptrIndicator.setVisibility(View.GONE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            ptrIndicator.setElevation(dp(8));
        }
        FrameLayout.LayoutParams ptrParams = new FrameLayout.LayoutParams(
                dp(40), dp(40), Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        ptrParams.topMargin = dp(-46);
        browserTabWrapper.addView(ptrIndicator, ptrParams);

        buildAutoClickerOverlay(browserTabWrapper);

        authHintBar = buildAuthHintBar();
        authHintBar.setVisibility(View.GONE);

        browserOverlay = overlay;
        applyNavPosition(navBottom, false);
        applyActiveTheme();
        return overlay;
    }

    private LinearLayout buildErrorBanner() {
        LinearLayout banner = new LinearLayout(this);
        banner.setOrientation(LinearLayout.VERTICAL);
        banner.setBackgroundColor(Color.parseColor("#2A1525"));
        banner.setPadding(dp(14), dp(10), dp(14), dp(10));

        errorTitleTv = new TextView(this);
        errorTitleTv.setTextColor(Color.parseColor("#FCA5A5"));
        errorTitleTv.setTypeface(Typeface.DEFAULT_BOLD);
        errorTitleTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        banner.addView(errorTitleTv);

        errorDetailTv = new TextView(this);
        errorDetailTv.setTextColor(Color.parseColor("#FDE68A"));
        errorDetailTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        errorDetailTv.setPadding(0, dp(3), 0, dp(8));
        banner.addView(errorDetailTv);

        LinearLayout actions = new LinearLayout(this);
        actions.setOrientation(LinearLayout.HORIZONTAL);
        Button retryBtn = new Button(this);
        retryBtn.setText("Retry");
        retryBtn.setAllCaps(false);
        retryBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        retryBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                NativeTab tab = getActiveTab();
                hideErrorBanner();
                if (tab != null && !TextUtils.isEmpty(lastFailedUrl)) {
                    loadUrlForTab(tab, lastFailedUrl);
                }
            }
        });
        Button extBtn = new Button(this);
        extBtn.setText("Open in Custom Tab");
        extBtn.setAllCaps(false);
        extBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        extBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                String u = TextUtils.isEmpty(lastFailedUrl) ? getActiveUrl() : lastFailedUrl;
                if (TextUtils.isEmpty(u)) return;
                if (isAuthOrCallbackUrlString(u)) {
                    openGoogleSignInInSameFlow(u);
                } else {
                    openInCustomTabInternal(u);
                }
            }
        });
        actions.addView(retryBtn);
        LinearLayout.LayoutParams extLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        extLp.setMargins(dp(8), 0, 0, 0);
        actions.addView(extBtn, extLp);
        banner.addView(actions);
        return banner;
    }

    private LinearLayout buildAuthHintBar() {
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setBackgroundColor(Color.parseColor("#111827"));
        bar.setPadding(dp(12), dp(8), dp(10), dp(8));

        TextView msg = new TextView(this);
        msg.setText("Still signed out?");
        msg.setTextColor(Color.parseColor("#E5E7EB"));
        msg.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        bar.addView(msg, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView retryAuthBtn = makeHintSmallBtn("Retry Google Sign-In", "#7C3AED", "#FFFFFF");
        retryAuthBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openGoogleSignInInSameFlow(TextUtils.isEmpty(lastGoogleAuthUrl) ? PAGE_ONE_URL : lastGoogleAuthUrl);
            }
        });
        LinearLayout.LayoutParams p1Lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(28));
        p1Lp.setMargins(dp(6), 0, dp(5), 0);
        bar.addView(retryAuthBtn, p1Lp);

        TextView refreshBtn = makeHintSmallBtn("Refresh Page", "#2563EB", "#FFFFFF");
        refreshBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                CookieManager.getInstance().flush();
                WebView wv = getActiveWebView();
                if (wv != null && !TextUtils.isEmpty(wv.getUrl())) {
                    wv.reload();
                } else {
                    syncAndForceLoadPageOne(keepAuthFallbackBannerVisible);
                }
            }
        });
        LinearLayout.LayoutParams relLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(28));
        relLp.setMargins(0, 0, dp(5), 0);
        bar.addView(refreshBtn, relLp);

        TextView dismissBtn = makeHintSmallBtn("✕", "#374151", "#FFFFFF");
        dismissBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                String host = getHostSafe(getActiveUrl());
                if (!TextUtils.isEmpty(host)) dismissedAuthHintHosts.add(host);
                keepAuthFallbackBannerVisible = false;
                authHintBar.setVisibility(View.GONE);
            }
        });
        bar.addView(dismissBtn, new LinearLayout.LayoutParams(dp(28), dp(28)));
        return bar;
    }

    private Button makeToolbarButton(String label) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        b.setBackgroundColor(Color.TRANSPARENT);
        b.setPadding(0, 0, 0, 0);
        b.setMinimumWidth(0);
        b.setMinWidth(0);
        b.setMinimumHeight(0);
        b.setMinHeight(0);
        return b;
    }

    // ---- CHROME ANDROID PER-TAB "DESKTOP SITE" HELPERS ----

    private NativeTab getActiveTab() {
        if (activeTabIndex < 0 || activeTabIndex >= tabs.size()) return null;
        return tabs.get(activeTabIndex);
    }

    private void applyDesktopSiteToTab(NativeTab tab) {
        if (tab == null || tab.webView == null) return;
        boolean enabled = tab.desktopSite;
        WebSettings s = tab.webView.getSettings();
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(enabled);
        s.setTextZoom(pageZoom);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        // Keep initialScale=0 like Chrome so natural pinch-to-zoom and double-tap zoom work properly
        tab.webView.setInitialScale(0);
        s.setUserAgentString(enabled ? DESKTOP_USER_AGENT : null);
    }

    private String convertUrlForDesktopSite(String rawUrl, boolean desktop) {
        if (TextUtils.isEmpty(rawUrl)) return rawUrl;
        try {
            Uri u = Uri.parse(rawUrl);
            String host = u.getHost();
            if (TextUtils.isEmpty(host)) return rawUrl;
            String lower = host.toLowerCase(Locale.US);
            if (desktop) {
                String nextHost = null;
                if ("m.youtube.com".equals(lower)) {
                    nextHost = "www.youtube.com";
                } else if ("m.facebook.com".equals(lower)) {
                    nextHost = "www.facebook.com";
                } else if ("mobile.twitter.com".equals(lower)) {
                    nextHost = "twitter.com";
                } else if (lower.endsWith(".m.wikipedia.org")) {
                    nextHost = lower.replace(".m.wikipedia.org", ".wikipedia.org");
                }
                if (nextHost != null) {
                    Uri.Builder b = u.buildUpon().authority(nextHost);
                    if ("www.youtube.com".equals(nextHost)) {
                        b.clearQuery();
                        boolean hasApp = false;
                        for (String name : u.getQueryParameterNames()) {
                            if ("app".equals(name)) {
                                hasApp = true;
                                b.appendQueryParameter("app", "desktop");
                            } else {
                                for (String val : u.getQueryParameters(name)) {
                                    b.appendQueryParameter(name, val);
                                }
                            }
                        }
                        if (!hasApp) {
                            b.appendQueryParameter("app", "desktop");
                        }
                    }
                    return b.build().toString();
                }
            } else if ("www.youtube.com".equals(lower) && "desktop".equals(u.getQueryParameter("app"))) {
                Uri.Builder b = u.buildUpon().clearQuery();
                for (String name : u.getQueryParameterNames()) {
                    if (!"app".equals(name)) {
                        for (String val : u.getQueryParameters(name)) {
                            b.appendQueryParameter(name, val);
                        }
                    }
                }
                return b.build().toString();
            }
        } catch (Exception ignored) {}
        return rawUrl;
    }

    private void loadUrlForTab(NativeTab tab, String url) {
        if (tab == null || tab.webView == null || TextUtils.isEmpty(url)) return;
        if (tab.desktopSite) {
            Map<String, String> headers = new HashMap<String, String>();
            headers.put("Cache-Control", "no-cache");
            headers.put("Pragma", "no-cache");
            headers.put("Sec-CH-UA-Mobile", "?0");
            headers.put("Sec-CH-UA-Platform", "\"Linux\"");
            tab.webView.loadUrl(convertUrlForDesktopSite(url, true), headers);
        } else {
            tab.webView.loadUrl(url);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @SuppressWarnings("deprecation")
    private WebView createConfiguredTabWebView(final NativeTab tabRef) {
        WebView wv = new WebView(this);
        wv.setBackgroundColor(Color.WHITE);
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportMultipleWindows(true);
        s.setAllowFileAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setAllowContentAccess(true);
        s.setSavePassword(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setGeolocationEnabled(false);

        tabRef.webView = wv;
        applyDesktopSiteToTab(tabRef);
        attachPullToRefresh(wv);
        attachLinkLongPressMenu(wv);

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cookieManager.setAcceptThirdPartyCookies(wv, true);
        }

        wv.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimeType, long contentLength) {
                enqueueDownload(url, userAgent, contentDisposition, mimeType);
            }
        });

        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (view != getActiveWebView()) return;
                if (newProgress >= 100) {
                    progressBar.setVisibility(View.GONE);
                    hidePtrIndicator();
                } else {
                    progressBar.setVisibility(View.VISIBLE);
                    progressBar.setProgress(newProgress);
                }
            }

            @Override
            public void onReceivedTitle(WebView view, String title) {
                if (!TextUtils.isEmpty(title)) {
                    tabRef.title = title;
                    recordHistory(tabRef.url, title);
                    renderTabStrip();
                }
            }

            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                return handleWebViewCreateWindow(resultMsg, tabRef.id);
            }

            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> callback, FileChooserParams params) {
                return launchFileChooser(callback, params);
            }

            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customVideoView != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                customVideoView = view;
                customViewCallback = callback;
                customViewContainer.addView(view, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                customViewContainer.setVisibility(View.VISIBLE);
                applySystemBarsImmersive(true);
            }

            @Override
            public void onHideCustomView() {
                if (customVideoView == null) return;
                customViewContainer.removeView(customVideoView);
                customVideoView = null;
                customViewContainer.setVisibility(View.GONE);
                if (customViewCallback != null) {
                    customViewCallback.onCustomViewHidden();
                    customViewCallback = null;
                }
                applySystemBarsImmersive(fullScreenMode);
            }
        });

        wv.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                // Never intercept or block normal website requests!
                return null;
            }

            @Override
            public void onLoadResource(WebView view, String url) {
                if (!TextUtils.isEmpty(url) && url.contains("accounts.google.com/gsi/client")) {
                    if (view == getActiveWebView()) {
                        showAuthHintBarIfNotDismissed(tabRef.url);
                    }
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) return false;
                return handleExternalBrowserNavigation(request.getUrl().toString());
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleExternalBrowserNavigation(url);
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                tabRef.url = url;
                if (!TextUtils.isEmpty(url) && !"about:blank".equalsIgnoreCase(url) && !tabRef.navigatingInternalHistory) {
                    pushTabHistory(tabRef, url);
                }
                renderTabStrip();
                if (view == getActiveWebView()) {
                    hideErrorBanner();
                    if (!keepAuthFallbackBannerVisible) {
                        authHintBar.setVisibility(View.GONE);
                    }
                    if (!TextUtils.isEmpty(url) && !addressBar.hasFocus()) {
                        addressBar.setText(url);
                    }
                    updateNavButtonStates();
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                tabRef.url = url;
                if (tabRef.navigatingInternalHistory) {
                    tabRef.navigatingInternalHistory = false;
                } else if (!TextUtils.isEmpty(url) && !"about:blank".equalsIgnoreCase(url)) {
                    pushTabHistory(tabRef, url);
                }
                if (!TextUtils.isEmpty(url)) {
                    recordHistory(url, TextUtils.isEmpty(tabRef.title) ? url : tabRef.title);
                }
                if (view == getActiveWebView()) {
                    progressBar.setVisibility(View.GONE);
                    if (!TextUtils.isEmpty(url) && !addressBar.hasFocus()) {
                        addressBar.setText(url);
                    }
                    updateNavButtonStates();
                    dispatchActiveTabSyncToAppWebView(tabRef);
                }
                CookieManager.getInstance().flush();
                renderTabStrip();
                if (hintFinderOpen && view == getActiveWebView()) {
                    mainHandler.postDelayed(new Runnable() {
                        @Override
                        public void run() {
                            if (hintFinderOpen) {
                                autoDetectAndHighlightHint();
                            }
                        }
                    }, 550);
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame() && view == getActiveWebView()) {
                    lastFailedUrl = request.getUrl() != null ? request.getUrl().toString() : "";
                    String desc = error != null && error.getDescription() != null
                            ? error.getDescription().toString() : "Network error";
                    showErrorBanner("Page could not be loaded", desc + (TextUtils.isEmpty(lastFailedUrl) ? "" : "\n" + lastFailedUrl));
                }
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, android.net.http.SslError error) {
                handler.cancel();
                if (view == getActiveWebView()) {
                    lastFailedUrl = view.getUrl() != null ? view.getUrl() : "";
                    showErrorBanner("Secure connection failed (SSL)", "Certificate verification failed. Connection stopped for your safety.");
                }
            }
        });
        return wv;
    }

    @SuppressLint("SetJavaScriptEnabled")
    private boolean handleWebViewCreateWindow(Message resultMsg, final String openerTabId) {
        if (resultMsg == null || !(resultMsg.obj instanceof WebView.WebViewTransport)) {
            return false;
        }
        final boolean[] handled = new boolean[]{false};
        final WebView transport = new WebView(MainActivity.this);
        WebSettings ts = transport.getSettings();
        ts.setJavaScriptEnabled(true);
        ts.setDomStorageEnabled(true);
        ts.setDatabaseEnabled(true);
        ts.setJavaScriptCanOpenWindowsAutomatically(true);
        ts.setSupportMultipleWindows(false);
        ts.setAllowFileAccess(false);
        ts.setAllowContentAccess(false);
        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cm.setAcceptThirdPartyCookies(transport, true);
        }

        final Runnable cleanup = new Runnable() {
            @Override
            public void run() {
                try {
                    transport.stopLoading();
                    transport.destroy();
                } catch (Exception ignored) {}
            }
        };

        transport.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onCloseWindow(WebView window) {
                mainHandler.post(cleanup);
            }
        });

        transport.setWebViewClient(new WebViewClient() {
            private boolean dispatchPopup(String popupUrl) {
                if (handled[0]) return true;
                if (TextUtils.isEmpty(popupUrl) || "about:blank".equalsIgnoreCase(popupUrl)) {
                    return false;
                }
                handled[0] = true;
                handlePopupUrl(popupUrl, openerTabId);
                mainHandler.post(cleanup);
                return true;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                String popupUrl = req != null && req.getUrl() != null ? req.getUrl().toString() : "";
                return dispatchPopup(popupUrl);
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String popupUrl) {
                return dispatchPopup(popupUrl);
            }

            @Override
            public void onPageStarted(WebView v, String popupUrl, Bitmap favicon) {
                dispatchPopup(popupUrl);
            }
        });

        WebView.WebViewTransport wt = (WebView.WebViewTransport) resultMsg.obj;
        wt.setWebView(transport);
        resultMsg.sendToTarget();
        mainHandler.postDelayed(cleanup, 8000L);
        return true;
    }

    private void handlePopupUrl(String popupUrl, String openerTabId) {
        if (TextUtils.isEmpty(popupUrl)) return;
        Uri uri = Uri.parse(popupUrl);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.US);
        if ("http".equals(scheme) || "https".equals(scheme)) {
            if (isGoogleOrOAuthPopupUrl(uri)) {
                Toast.makeText(this, "Opening Google Sign-In in Custom Tab...", Toast.LENGTH_SHORT).show();
                openGoogleSignInInSameFlow(popupUrl);
            } else {
                // Save parent tab scroll position and open popup/external link in a linked child tab
                int openerIdx = findTabIndexById(openerTabId);
                if (openerIdx >= 0 && tabs.get(openerIdx).webView != null) {
                    tabs.get(openerIdx).savedScrollY = tabs.get(openerIdx).webView.getScrollY();
                }
                openUrlInBrowser(popupUrl, true, true, openerTabId);
            }
        } else {
            handleSpecialScheme(popupUrl);
        }
    }

    private boolean isUnwantedDashboardRedirect(Uri uri) {
        if (uri == null) return false;
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.US);
        String path = uri.getPath() == null ? "" : uri.getPath().toLowerCase(Locale.US);
        boolean isR2y2Host = "r2y2.com".equals(host) || "www.r2y2.com".equals(host);
        if (!isR2y2Host) return false;
        return path.equals("/dashboard")
                || path.startsWith("/dashboard/")
                || path.equals("/my-sites")
                || path.startsWith("/my-sites/")
                || path.equals("/mysites")
                || path.startsWith("/mysites/")
                || path.equals("/home")
                || path.startsWith("/home/");
    }

    private boolean handleExternalBrowserNavigation(String url) {
        if (TextUtils.isEmpty(url)) return false;
        Uri uri = Uri.parse(url);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.US);
        if ("http".equals(scheme) || "https".equals(scheme)) {
            if (isUnwantedDashboardRedirect(uri)) {
                syncAndForceLoadPageOne(keepAuthFallbackBannerVisible);
                return true;
            }
            if (isGoogleOrOAuthPopupUrl(uri)) {
                Toast.makeText(this, "Opening Google Sign-In in Custom Tab...", Toast.LENGTH_SHORT).show();
                openGoogleSignInInSameFlow(url);
                return true;
            }
            return false;
        }
        return handleSpecialScheme(url);
    }

    private boolean isAuthOrCallbackUrlString(String rawUrl) {
        if (TextUtils.isEmpty(rawUrl)) return false;
        try {
            return isAuthOrCallbackUrl(Uri.parse(rawUrl));
        } catch (Exception e) {
            return false;
        }
    }

    private boolean isAuthOrCallbackUrl(Uri uri) {
        if (uri == null) return false;
        if (isGoogleOrOAuthPopupUrl(uri)) return true;
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.US);
        String path = uri.getPath() == null ? "" : uri.getPath().toLowerCase(Locale.US);
        if (path.contains("/auth/callback") || path.contains("/oauth2")) {
            return true;
        }
        return ("r2y2.com".equals(host) || "www.r2y2.com".equals(host))
                && (path.startsWith("/login") || path.startsWith("/auth"));
    }

    private boolean isGoogleOrOAuthPopupUrl(Uri uri) {
        if (uri == null) return false;
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.US);
        String path = uri.getPath() == null ? "" : uri.getPath().toLowerCase(Locale.US);
        if ("accounts.google.com".equals(host) || host.endsWith(".accounts.google.com")) {
            return true;
        }
        if ("oauth2.googleapis.com".equals(host)) {
            return true;
        }
        if ((host.endsWith(".firebaseapp.com") || host.endsWith(".web.app"))
                && path.contains("/__/auth/")) {
            return true;
        }
        return path.contains("/oauth2") || path.contains("/auth/callback");
    }

    private boolean handleSpecialScheme(String url) {
        if (TextUtils.isEmpty(url)) return true;
        String lower = url.toLowerCase(Locale.US);
        // Never allow intent:// or googlechrome:// handoffs to kick auth/r2y2 URLs out to standalone Chrome
        if (lower.startsWith("intent://")) {
            try {
                Intent parsed = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                String fallbackUrl = parsed.getStringExtra("browser_fallback_url");
                String candidate = !TextUtils.isEmpty(fallbackUrl) ? fallbackUrl : parsed.getDataString();
                if (!TextUtils.isEmpty(candidate)
                        && (candidate.startsWith("http://") || candidate.startsWith("https://"))) {
                    Uri cu = Uri.parse(candidate);
                    if (isAuthOrCallbackUrl(cu)) {
                        openGoogleSignInInSameFlow(candidate);
                        return true;
                    }
                    String chost = cu.getHost() == null ? "" : cu.getHost().toLowerCase(Locale.US);
                    if (chost.contains("r2y2.com")) {
                        openUrlInBrowser(candidate, false);
                        return true;
                    }
                }
                String pkg = parsed.getPackage();
                if ("com.android.chrome".equals(pkg) || "com.chrome.beta".equals(pkg) || "com.chrome.dev".equals(pkg)) {
                    return true;
                }
            } catch (Exception ignored) {
                return true;
            }
            return true;
        }
        if (lower.startsWith("googlechrome://") || lower.startsWith("googlechromes://")) {
            try {
                Uri chromeUri = Uri.parse(url);
                String innerUrl = chromeUri.getQueryParameter("url");
                if (!TextUtils.isEmpty(innerUrl)) {
                    if (isAuthOrCallbackUrlString(innerUrl)) {
                        openGoogleSignInInSameFlow(innerUrl);
                    } else {
                        openUrlInBrowser(innerUrl, false);
                    }
                }
            } catch (Exception ignored) {}
            return true;
        }
        if (lower.startsWith("r2y2://")) {
            Intent fake = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            handleAuthCallbackIntent(fake);
            return true;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            startActivity(intent);
            return true;
        } catch (ActivityNotFoundException e) {
            return true;
        } catch (Exception e) {
            return true;
        }
    }

    private String findCustomTabsProviderPackage() {
        PackageManager pm = getPackageManager();
        if (pm == null) return null;
        Intent serviceIntent = new Intent("android.support.customtabs.action.CustomTabsService");
        List<ResolveInfo> resolved;
        try {
            resolved = pm.queryIntentServices(serviceIntent, 0);
        } catch (Exception e) {
            return null;
        }
        if (resolved == null || resolved.isEmpty()) return null;

        Set<String> available = new HashSet<String>();
        for (ResolveInfo info : resolved) {
            if (info != null && info.serviceInfo != null && !TextUtils.isEmpty(info.serviceInfo.packageName)) {
                available.add(info.serviceInfo.packageName);
            }
        }
        String[] preferred = new String[]{
                "com.android.chrome",
                "com.chrome.beta",
                "com.chrome.dev",
                "com.sec.android.app.sbrowser",
                "org.mozilla.firefox"
        };
        for (String pkg : preferred) {
            if (available.contains(pkg)) return pkg;
        }
        for (String pkg : available) {
            return pkg;
        }
        return null;
    }

    private void loadUrlDirectlyInsideAppWebView(String url) {
        if (TextUtils.isEmpty(url)) return;
        hideErrorBanner();
        if (browserOverlay != null) {
            browserOverlay.setVisibility(View.VISIBLE);
        }
        if (tabs.isEmpty()) {
            NativeTab created = new NativeTab(null, url, url, null);
            pushTabHistory(created, url);
            WebView wv = createConfiguredTabWebView(created);
            created.webView = wv;
            tabs.add(created);
            tabHost.addView(wv, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            switchToTab(0);
            loadUrlForTab(created, url);
        } else {
            NativeTab current = tabs.get(Math.max(0, activeTabIndex));
            current.url = url;
            pushTabHistory(current, url);
            addressBar.setText(url);
            loadUrlForTab(current, url);
        }
        updateNavButtonStates();
        updateTabCountBadge();
    }

    private void openGoogleSignInInSameFlow(String rawAuthUrl) {
        String target = TextUtils.isEmpty(rawAuthUrl) ? PAGE_ONE_URL : rawAuthUrl;
        lastGoogleAuthUrl = target;
        isGoogleAuthPending = true;
        keepAuthFallbackBannerVisible = true;
        if (authHintBar != null) {
            authHintBar.setVisibility(View.VISIBLE);
        }
        launchCustomTabSameFlow(target, true);
    }

    private void syncAndReturnToPageOne() {
        CookieManager.getInstance().flush();
        if (!isGoogleAuthPending) return;
        isGoogleAuthPending = false;
        syncAndForceLoadPageOne(true);
    }

    private void syncAndForceLoadPageOne(final boolean showFallbackBanner) {
        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        WebView activeWv = getActiveWebView();
        if (activeWv != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cookieManager.setAcceptThirdPartyCookies(activeWv, true);
        }
        cookieManager.flush();

        keepAuthFallbackBannerVisible = showFallbackBanner;
        if (browserOverlay != null) {
            browserOverlay.setVisibility(View.VISIBLE);
        }
        if (authHintBar != null && showFallbackBanner) {
            authHintBar.setVisibility(View.VISIBLE);
        }
        mainHandler.postDelayed(new Runnable() {
            @Override
            public void run() {
                openUrlInBrowser(PAGE_ONE_URL, false);
                CookieManager.getInstance().flush();
                if (authHintBar != null && keepAuthFallbackBannerVisible) {
                    authHintBar.setVisibility(View.VISIBLE);
                }
                if (appWebView != null) {
                    appWebView.evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('r2y2:auth-callback',{detail:{url:'" + PAGE_ONE_URL + "'}}));",
                            null
                    );
                }
            }
        }, 200L);
    }

    private void launchCustomTabSameFlow(String url, boolean isAuthFlow) {
        if (TextUtils.isEmpty(url)) return;
        String providerPkg = findCustomTabsProviderPackage();
        if (providerPkg == null) {
            // Never launch standalone Chrome browser when no Custom Tabs provider is available.
            // Keep navigation inside the app's own WebView flow.
            if (isAuthFlow) {
                isGoogleAuthPending = false;
                keepAuthFallbackBannerVisible = true;
                if (authHintBar != null) authHintBar.setVisibility(View.VISIBLE);
            }
            Toast.makeText(this, "No Custom Tab provider found; loading inside app browser.", Toast.LENGTH_SHORT).show();
            loadUrlDirectlyInsideAppWebView(url);
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            Bundle extras = new Bundle();
            extras.putBinder("android.support.customtabs.extra.SESSION", null);
            intent.putExtras(extras);
            intent.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR",
                    Color.parseColor(BROWSER_THEMES[themeIndex][3]));
            intent.putExtra("android.support.customtabs.extra.TITLE_VISIBILITY", 1);
            intent.putExtra("android.support.customtabs.extra.ENABLE_URLBAR_HIDING", true);
            intent.putExtra("android.support.customtabs.extra.EXTRA_ENABLE_INSTANT_APPS", false);
            intent.putExtra("android.support.customtabs.extra.DEFAULT_SHARE_MENU_ITEM", false);
            intent.putExtra("android.support.customtabs.extra.SHARE_STATE", 2);
            intent.putExtra("com.android.browser.application_id", getPackageName());
            // Bind strictly to this Activity task as an in-app Custom Tabs sheet
            // (never FLAG_ACTIVITY_NEW_TASK or FLAG_ACTIVITY_MULTIPLE_TASK)
            intent.setPackage(providerPkg);
            intent.addFlags(Intent.FLAG_ACTIVITY_NO_HISTORY);
            startActivity(intent);
        } catch (Exception e) {
            // Graceful fallback: stay inside the app's own WebView flow instead of external Chrome
            if (isAuthFlow) {
                isGoogleAuthPending = false;
                keepAuthFallbackBannerVisible = true;
                if (authHintBar != null) authHintBar.setVisibility(View.VISIBLE);
            }
            Toast.makeText(this, "Opening inside app browser...", Toast.LENGTH_SHORT).show();
            loadUrlDirectlyInsideAppWebView(url);
        }
    }

    private void openInCustomTabInternal(String url) {
        if (TextUtils.isEmpty(url)) return;
        try {
            Uri parsed = Uri.parse(url);
            if (isAuthOrCallbackUrl(parsed)) {
                openGoogleSignInInSameFlow(url);
                return;
            }
        } catch (Exception ignored) {}
        launchCustomTabSameFlow(url, false);
    }

    private void showAuthHintBarIfNotDismissed(String url) {
        String host = getHostSafe(url);
        if (!TextUtils.isEmpty(host) && dismissedAuthHintHosts.contains(host)) return;
        if (authHintBar != null) {
            authHintBar.setVisibility(View.VISIBLE);
        }
    }

    private String getHostSafe(String url) {
        try {
            return TextUtils.isEmpty(url) ? "" : String.valueOf(Uri.parse(url).getHost()).toLowerCase(Locale.US);
        } catch (Exception e) {
            return "";
        }
    }

    private int findTabIndexById(String id) {
        if (TextUtils.isEmpty(id)) return -1;
        for (int i = 0; i < tabs.size(); i++) {
            if (id.equals(tabs.get(i).id)) return i;
        }
        return -1;
    }

    private void pushTabHistory(NativeTab tab, String rawUrl) {
        if (tab == null || TextUtils.isEmpty(rawUrl) || "about:blank".equalsIgnoreCase(rawUrl)) return;
        if (tab.urlHistoryIndex >= 0 && tab.urlHistoryIndex < tab.urlHistory.size()) {
            if (rawUrl.equals(tab.urlHistory.get(tab.urlHistoryIndex))) return;
        }
        // Trim forward entries after current index
        while (tab.urlHistory.size() > tab.urlHistoryIndex + 1) {
            tab.urlHistory.remove(tab.urlHistory.size() - 1);
        }
        tab.urlHistory.add(rawUrl);
        // Keep history bounded
        if (tab.urlHistory.size() > 80) {
            tab.urlHistory.remove(0);
        }
        tab.urlHistoryIndex = tab.urlHistory.size() - 1;
    }

    private void recordMruTab(String tabId) {
        if (TextUtils.isEmpty(tabId)) return;
        mruTabIds.remove(tabId);
        mruTabIds.add(tabId);
    }

    private void dispatchActiveTabSyncToAppWebView(NativeTab tab) {
        if (appWebView == null || tab == null) return;
        String syncUrl = (tab.webView != null && !TextUtils.isEmpty(tab.webView.getUrl()))
                ? tab.webView.getUrl() : tab.url;
        if (TextUtils.isEmpty(syncUrl)) return;
        if (!syncUrl.startsWith("http://") && !syncUrl.startsWith("https://")) return;
        String syncTitle = TextUtils.isEmpty(tab.title) ? "" : tab.title;
        String js = "window.dispatchEvent(new CustomEvent('r2y2:native-tab-sync',{detail:{url:"
                + JSONObject.quote(syncUrl) + ",title:" + JSONObject.quote(syncTitle) + "}}));";
        appWebView.evaluateJavascript(js, null);
    }

    private void openUrlInBrowser(String rawUrl, boolean newTab) {
        openUrlInBrowser(rawUrl, newTab, true, null);
    }

    private void openUrlInBrowser(String rawUrl, boolean newTab, boolean switchToNewTab) {
        String opener = (newTab && activeTabIndex >= 0 && activeTabIndex < tabs.size())
                ? tabs.get(activeTabIndex).id : null;
        openUrlInBrowser(rawUrl, newTab, switchToNewTab, opener);
    }

    private int getTabRemainingSeconds(NativeTab t) {
        if (t == null || t.timerCompleted || t.timerDurationSec <= 0 || t.timerStartMs <= 0L) {
            return 0;
        }
        long endMs = t.timerStartMs + (t.timerDurationSec * 1000L);
        long diffMs = endMs - System.currentTimeMillis();
        if (diffMs <= 0L) {
            t.timerCompleted = true;
            return 0;
        }
        return (int) Math.ceil(diffMs / 1000.0);
    }

    private void startTabTimer(NativeTab t, int durationSec) {
        if (t == null || durationSec <= 0) return;
        t.timerStartMs = System.currentTimeMillis();
        t.timerDurationSec = durationSec;
        t.timerCompleted = false;
        renderTabStrip();
        ensureTabTimerTickerRunning();
    }

    private boolean hasAnyActiveTabTimer() {
        for (int i = 0; i < tabs.size(); i++) {
            if (getTabRemainingSeconds(tabs.get(i)) > 0) return true;
        }
        return false;
    }

    private void stopTabTimerTicker() {
        if (tabTimerTickRunnable != null) {
            mainHandler.removeCallbacks(tabTimerTickRunnable);
            tabTimerTickRunnable = null;
        }
    }

    private void ensureTabTimerTickerRunning() {
        if (browserOverlay == null || browserOverlay.getVisibility() != View.VISIBLE) return;
        if (!hasAnyActiveTabTimer()) {
            stopTabTimerTicker();
            return;
        }
        if (tabTimerTickRunnable != null) return;
        tabTimerTickRunnable = new Runnable() {
            @Override
            public void run() {
                if (browserOverlay == null || browserOverlay.getVisibility() != View.VISIBLE) {
                    tabTimerTickRunnable = null;
                    return;
                }
                renderTabStrip();
                if (hasAnyActiveTabTimer()) {
                    mainHandler.postDelayed(this, 1000L);
                } else {
                    tabTimerTickRunnable = null;
                }
            }
        };
        mainHandler.postDelayed(tabTimerTickRunnable, 1000L);
    }

    private NativeTab openUrlInBrowser(String rawUrl, boolean newTab, boolean switchToNewTab, String openerTabId, int timerDurationSec) {
        String target = normalizeUserInputToUrl(rawUrl);
        if (TextUtils.isEmpty(target)) return null;
        Uri uri = Uri.parse(target);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.US);
        if (!"http".equals(scheme) && !"https".equals(scheme)) return null;
        if (isGoogleOrOAuthPopupUrl(uri)) {
            openInCustomTabInternal(target);
            return null;
        }
        hideErrorBanner();
        browserOverlay.setVisibility(View.VISIBLE);
        NativeTab resultTab;
        if (tabs.isEmpty() || newTab) {
            if (!TextUtils.isEmpty(openerTabId)) {
                int pIdx = findTabIndexById(openerTabId);
                if (pIdx >= 0 && tabs.get(pIdx).webView != null) {
                    tabs.get(pIdx).savedScrollY = tabs.get(pIdx).webView.getScrollY();
                }
            }
            NativeTab created = new NativeTab(null, target, target, openerTabId);
            pushTabHistory(created, target);
            WebView wv = createConfiguredTabWebView(created);
            created.webView = wv;
            tabs.add(created);
            tabHost.addView(wv, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            if (timerDurationSec > 0) {
                created.timerStartMs = System.currentTimeMillis();
                created.timerDurationSec = timerDurationSec;
                created.timerCompleted = false;
            }
            if (switchToNewTab || tabs.size() == 1) {
                switchToTab(tabs.size() - 1);
            } else {
                wv.setVisibility(View.GONE);
                updateTabCountBadge();
            }
            loadUrlForTab(created, target);
            resultTab = created;
        } else {
            NativeTab current = tabs.get(activeTabIndex);
            current.url = target;
            pushTabHistory(current, target);
            addressBar.setText(target);
            loadUrlForTab(current, target);
            resultTab = current;
        }
        updateNavButtonStates();
        updateTabCountBadge();
        ensureTabTimerTickerRunning();
        return resultTab;
    }

    private void openUrlInBrowser(String rawUrl, boolean newTab, boolean switchToNewTab, String openerTabId) {
        openUrlInBrowser(rawUrl, newTab, switchToNewTab, openerTabId, 0);
    }

    private void openBackgroundTabSilently(String rawUrl) {
        String target = normalizeUserInputToUrl(rawUrl);
        if (TextUtils.isEmpty(target)) return;
        Uri uri = Uri.parse(target);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.US);
        if (!"http".equals(scheme) && !"https".equals(scheme)) return;
        if (isGoogleOrOAuthPopupUrl(uri)) return;

        NativeTab created = new NativeTab(null, target, target, null);
        created.timerStartMs = System.currentTimeMillis();
        created.timerDurationSec = 40;
        created.timerCompleted = false;
        pushTabHistory(created, target);
        WebView wv = createConfiguredTabWebView(created);
        created.webView = wv;
        tabs.add(created);
        tabHost.addView(wv, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        wv.setVisibility(View.GONE);
        if (activeTabIndex < 0) {
            activeTabIndex = 0;
        }
        updateNavButtonStates();
        updateTabCountBadge();
        ensureTabTimerTickerRunning();
        loadUrlForTab(created, target);
    }

    /**
     * Focuses an existing native tab that matches `rawUrl` (keeping its exact DOM,
     * history, and scroll position) or opens it in a NEW tab without overwriting
     * any unrelated open tab (prevents stale cards from jumping to google.com).
     */
    private void openOrFocusUrlInBrowser(String rawUrl) {
        String target = normalizeUserInputToUrl(rawUrl);
        if (TextUtils.isEmpty(target)) return;
        Uri uri = Uri.parse(target);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.US);
        if (!"http".equals(scheme) && !"https".equals(scheme)) return;
        if (isGoogleOrOAuthPopupUrl(uri)) {
            openInCustomTabInternal(target);
            return;
        }
        for (int i = 0; i < tabs.size(); i++) {
            NativeTab t = tabs.get(i);
            String cur = (t.webView != null && !TextUtils.isEmpty(t.webView.getUrl())) ? t.webView.getUrl() : t.url;
            if (urlsEquivalentForFocus(cur, target)) {
                hideErrorBanner();
                browserOverlay.setVisibility(View.VISIBLE);
                switchToTab(i);
                ensureTabTimerTickerRunning();
                return;
            }
        }
        // Not already open -> open in a new tab linked to current active tab so Back returns cleanly
        openUrlInBrowser(target, true, true);
    }

    private boolean urlsEquivalentForFocus(String a, String b) {
        if (TextUtils.isEmpty(a) || TextUtils.isEmpty(b)) return false;
        if (a.equals(b)) return true;
        String na = a.endsWith("/") ? a.substring(0, a.length() - 1) : a;
        String nb = b.endsWith("/") ? b.substring(0, b.length() - 1) : b;
        return na.equalsIgnoreCase(nb);
    }

    private void switchToTab(int index) {
        if (index < 0 || index >= tabs.size()) return;
        if (activeTabIndex >= 0 && activeTabIndex < tabs.size() && activeTabIndex != index) {
            NativeTab prev = tabs.get(activeTabIndex);
            if (prev.webView != null) {
                prev.savedScrollY = prev.webView.getScrollY();
            }
        }
        activeTabIndex = index;
        for (int i = 0; i < tabs.size(); i++) {
            tabs.get(i).webView.setVisibility(i == index ? View.VISIBLE : View.GONE);
        }
        final NativeTab active = tabs.get(index);
        recordMruTab(active.id);
        String display = TextUtils.isEmpty(active.webView.getUrl()) ? active.url : active.webView.getUrl();
        addressBar.setText(display == null ? "" : display);
        hideErrorBanner();
        if (!keepAuthFallbackBannerVisible) {
            authHintBar.setVisibility(View.GONE);
        }
        updateNavButtonStates();
        updateTabCountBadge();
        dispatchActiveTabSyncToAppWebView(active);
    }

    private void closeTab(int index) {
        if (index < 0 || index >= tabs.size()) return;
        NativeTab removed = tabs.remove(index);
        mruTabIds.remove(removed.id);
        String openerId = removed.openerTabId;
        tabHost.removeView(removed.webView);
        removed.webView.destroy();
        if (tabs.isEmpty()) {
            activeTabIndex = -1;
            updateTabCountBadge();
            closeBrowserOverlay();
            return;
        }
        // Return strictly to parent/opener tab first (e.g. YouTube -> cubig.club/account)
        int nextIdx = findTabIndexById(openerId);
        // Next fallback: most recently active remaining tab
        if (nextIdx < 0) {
            for (int i = mruTabIds.size() - 1; i >= 0; i--) {
                int candidate = findTabIndexById(mruTabIds.get(i));
                if (candidate >= 0) {
                    nextIdx = candidate;
                    break;
                }
            }
        }
        if (nextIdx < 0) {
            nextIdx = Math.min(index, tabs.size() - 1);
        }
        switchToTab(nextIdx);
    }

    private WebView getActiveWebView() {
        if (activeTabIndex < 0 || activeTabIndex >= tabs.size()) return null;
        return tabs.get(activeTabIndex).webView;
    }

    private String getActiveUrl() {
        WebView wv = getActiveWebView();
        if (wv != null && !TextUtils.isEmpty(wv.getUrl())) return wv.getUrl();
        if (activeTabIndex >= 0 && activeTabIndex < tabs.size()) return tabs.get(activeTabIndex).url;
        return "";
    }

    private void navigateFromAddressBar() {
        String raw = addressBar.getText() == null ? "" : addressBar.getText().toString().trim();
        if (raw.isEmpty()) return;
        hideKeyboard(addressBar);
        addressBar.clearFocus();
        String target = normalizeUserInputToUrl(raw);
        if (!TextUtils.isEmpty(target)) {
            openUrlInBrowser(target, false);
        }
    }

    private String normalizeUserInputToUrl(String raw) {
        String s = raw == null ? "" : raw.trim();
        if (s.isEmpty()) return "";
        if (s.startsWith("http://") || s.startsWith("https://")) {
            return s;
        }
        if (s.contains(" ") || !s.contains(".")) {
            try {
                return "https://www.google.com/search?q=" + URLEncoder.encode(s, "UTF-8");
            } catch (Exception e) {
                return "https://www.google.com/search?q=" + Uri.encode(s);
            }
        }
        return "https://" + s;
    }

    private void closeBrowserOverlay() {
        dismissActiveMenu();
        stopNativeAutoClicker();
        stopTabTimerTicker();
        if (fullScreenMode) {
            setFullScreen(false);
        }
        NativeTab active = getActiveTab();
        if (active != null) {
            dispatchActiveTabSyncToAppWebView(active);
        }
        hideErrorBanner();
        hidePtrIndicator();
        browserOverlay.setVisibility(View.GONE);
    }

    private void updateNavButtonStates() {
        WebView wv = getActiveWebView();
        NativeTab active = getActiveTab();
        boolean canFwd = (wv != null && wv.canGoForward())
                || (active != null && active.urlHistoryIndex + 1 < active.urlHistory.size());
        backBtn.setAlpha(1.0f);
        fwdBtn.setEnabled(canFwd);
        fwdBtn.setAlpha(canFwd ? 1.0f : 0.35f);
    }

    private void updateTabCountBadge() {
        if (tabCountBtn != null) {
            tabCountBtn.setText(String.valueOf(Math.max(tabs.size(), 1)));
        }
        renderTabStrip();
    }

    private String shortTabLabel(NativeTab t) {
        String raw = TextUtils.isEmpty(t.title) ? t.url : t.title;
        if (TextUtils.isEmpty(raw)) return "New Tab";
        if (raw.startsWith("http://") || raw.startsWith("https://")) {
            try {
                String host = Uri.parse(raw).getHost();
                if (!TextUtils.isEmpty(host)) {
                    raw = host.startsWith("www.") ? host.substring(4) : host;
                }
            } catch (Exception ignored) {}
        }
        raw = raw.trim();
        return raw.length() > 16 ? raw.substring(0, 15) + "…" : raw;
    }

    private void renderTabStrip() {
        if (tabStripContainer == null) return;
        tabStripContainer.removeAllViews();
        View activeChipRef = null;
        String themeAccent = BROWSER_THEMES[themeIndex][4];
        int activeBgColor = Color.parseColor(BROWSER_THEMES[themeIndex][2]);
        for (int i = 0; i < tabs.size(); i++) {
            final int idx = i;
            NativeTab t = tabs.get(i);
            final boolean isActive = (i == activeTabIndex);

            LinearLayout chip = new LinearLayout(this);
            chip.setOrientation(LinearLayout.HORIZONTAL);
            chip.setGravity(Gravity.CENTER_VERTICAL);
            chip.setPadding(dp(10), dp(4), dp(4), dp(4));

            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(dp(14));
            if (isActive) {
                bg.setColor(activeBgColor);
                bg.setStroke(dp(1), Color.parseColor(themeAccent));
            } else {
                bg.setColor(Color.parseColor("#161326"));
                bg.setStroke(dp(1), Color.parseColor("#26223A"));
            }
            chip.setBackground(bg);

            TextView label = new TextView(this);
            label.setText((t.desktopSite ? "▣ " : "") + shortTabLabel(t));
            label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            label.setSingleLine(true);
            label.setEllipsize(TextUtils.TruncateAt.END);
            label.setTextColor(isActive ? Color.WHITE : Color.parseColor("#B5B0CE"));
            if (isActive) label.setTypeface(Typeface.DEFAULT_BOLD);
            chip.addView(label, new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

            int remSec = getTabRemainingSeconds(t);
            if (remSec > 0) {
                TextView timerBadge = new TextView(this);
                timerBadge.setText("⏱ " + remSec + "s");
                timerBadge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
                timerBadge.setTypeface(Typeface.DEFAULT_BOLD);
                timerBadge.setTextColor(Color.parseColor("#FCD34D"));
                timerBadge.setPadding(dp(5), dp(1), dp(5), dp(1));
                GradientDrawable timerBg = new GradientDrawable();
                timerBg.setCornerRadius(dp(9));
                timerBg.setColor(Color.parseColor("#33F59E0B"));
                timerBg.setStroke(dp(1), Color.parseColor("#80FBBF24"));
                timerBadge.setBackground(timerBg);
                LinearLayout.LayoutParams timerLp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                timerLp.setMargins(dp(4), 0, 0, 0);
                chip.addView(timerBadge, timerLp);
            }

            TextView closeBtn = new TextView(this);
            closeBtn.setText("✕");
            closeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            closeBtn.setGravity(Gravity.CENTER);
            closeBtn.setTextColor(isActive ? Color.parseColor("#D8B4FE") : Color.parseColor("#7D7898"));
            closeBtn.setPadding(dp(6), dp(2), dp(6), dp(2));
            closeBtn.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    closeTab(idx);
                }
            });
            chip.addView(closeBtn, new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

            chip.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    switchToTab(idx);
                }
            });

            LinearLayout.LayoutParams chipLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, dp(30));
            chipLp.setMargins(0, 0, dp(6), 0);
            tabStripContainer.addView(chip, chipLp);
            if (isActive) activeChipRef = chip;
        }

        TextView newTabBtn = new TextView(this);
        newTabBtn.setText("+");
        newTabBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        newTabBtn.setTypeface(Typeface.DEFAULT_BOLD);
        newTabBtn.setGravity(Gravity.CENTER);
        newTabBtn.setTextColor(Color.WHITE);
        newTabBtn.setContentDescription("New Tab");
        GradientDrawable plusBg = new GradientDrawable();
        plusBg.setCornerRadius(dp(15));
        plusBg.setColor(Color.parseColor(themeAccent));
        newTabBtn.setBackground(plusBg);
        newTabBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openUrlInBrowser("https://www.google.com/", true);
            }
        });
        LinearLayout.LayoutParams plusLp = new LinearLayout.LayoutParams(dp(30), dp(30));
        plusLp.setMargins(0, 0, dp(6), 0);
        tabStripContainer.addView(newTabBtn, plusLp);

        if (activeChipRef != null && tabStripScroll != null) {
            final View targetChip = activeChipRef;
            tabStripScroll.post(new Runnable() {
                @Override
                public void run() {
                    int scrollTo = Math.max(0, targetChip.getLeft() - dp(24));
                    tabStripScroll.smoothScrollTo(scrollTo, 0);
                }
            });
        }
    }

    private void showNativeLinkContextMenu(final String linkUrl) {
        if (TextUtils.isEmpty(linkUrl)) return;
        Uri uri = Uri.parse(linkUrl);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.US);
        if (!"http".equals(scheme) && !"https".equals(scheme)) return;

        String display = linkUrl.length() > 64 ? linkUrl.substring(0, 63) + "…" : linkUrl;
        final String[] options = new String[]{
                "Open in new tab",
                "Open in new tab & switch",
                "Copy link address",
                "Share link",
                "Open externally"
        };
        new AlertDialog.Builder(MainActivity.this)
                .setTitle(display)
                .setItems(options, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        String opener = (activeTabIndex >= 0 && activeTabIndex < tabs.size())
                                ? tabs.get(activeTabIndex).id : null;
                        if (which == 0) {
                            openUrlInBrowser(linkUrl, true, false, opener, 40);
                            Toast.makeText(MainActivity.this, "Tab opened in background", Toast.LENGTH_SHORT).show();
                        } else if (which == 1) {
                            openUrlInBrowser(linkUrl, true, true, opener, 40);
                        } else if (which == 2) {
                            ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                            if (cm != null) {
                                cm.setPrimaryClip(ClipData.newPlainText("Link", linkUrl));
                                Toast.makeText(MainActivity.this, "Link copied", Toast.LENGTH_SHORT).show();
                            }
                        } else if (which == 3) {
                            try {
                                Intent share = new Intent(Intent.ACTION_SEND);
                                share.setType("text/plain");
                                share.putExtra(Intent.EXTRA_TEXT, linkUrl);
                                startActivity(Intent.createChooser(share, "Share link"));
                            } catch (Exception e) {
                                Toast.makeText(MainActivity.this, "Unable to share link", Toast.LENGTH_SHORT).show();
                            }
                        } else if (which == 4) {
                            openInCustomTabInternal(linkUrl);
                        }
                    }
                })
                .show();
    }

    private void attachLinkLongPressMenu(final WebView wv) {
        wv.setOnLongClickListener(new View.OnLongClickListener() {
            @Override
            public boolean onLongClick(View v) {
                WebView.HitTestResult result = wv.getHitTestResult();
                if (result == null) return false;
                int type = result.getType();
                if (type == WebView.HitTestResult.SRC_ANCHOR_TYPE
                        || type == WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE) {
                    final String linkUrl = result.getExtra();
                    if (!TextUtils.isEmpty(linkUrl)) {
                        showNativeLinkContextMenu(linkUrl);
                        return true;
                    }
                }
                // Async fallback for nested links, cards, banners & ad wrappers via WebView Message
                if (type == WebView.HitTestResult.IMAGE_TYPE
                        || type == WebView.HitTestResult.UNKNOWN_TYPE) {
                    final Handler hrefHandler = new Handler(Looper.getMainLooper()) {
                        @Override
                        public void handleMessage(Message msg) {
                            String href = msg.getData() != null ? msg.getData().getString("url") : null;
                            if (!TextUtils.isEmpty(href)) {
                                showNativeLinkContextMenu(href);
                            }
                        }
                    };
                    wv.requestFocusNodeHref(hrefHandler.obtainMessage());
                    return false;
                }
                return false;
            }
        });
    }

    private void attachPullToRefresh(final WebView wv) {
        final float[] startX = new float[1];
        final float[] startY = new float[1];
        final float[] pullDist = new float[1];
        final boolean[] tracking = new boolean[1];
        final float threshold = dp(58);
        final float maxPull = dp(112);
        final float slop = dp(14);
        wv.setOnTouchListener(new View.OnTouchListener() {
            @Override
            public boolean onTouch(View v, MotionEvent event) {
                if (!pullToRefreshEnabled || ptrRefreshing || ptrIndicator == null) return false;
                int action = event.getActionMasked();
                if (action == MotionEvent.ACTION_DOWN) {
                    tracking[0] = (wv.getScrollY() == 0);
                    startX[0] = event.getRawX();
                    startY[0] = event.getRawY();
                    pullDist[0] = 0f;
                    return false;
                }
                if (event.getPointerCount() > 1) {
                    tracking[0] = false;
                    if (pullDist[0] > 0f) {
                        pullDist[0] = 0f;
                        hidePtrIndicator();
                    }
                    return false;
                }
                if (action == MotionEvent.ACTION_MOVE) {
                    if (!tracking[0]) return false;
                    if (wv.getScrollY() > 0) {
                        tracking[0] = false;
                        if (pullDist[0] > 0f) {
                            pullDist[0] = 0f;
                            hidePtrIndicator();
                        }
                        return false;
                    }
                    float dx = event.getRawX() - startX[0];
                    float dy = event.getRawY() - startY[0];
                    if (dy <= 0f || (Math.abs(dx) > Math.abs(dy) && pullDist[0] == 0f)) {
                        if (pullDist[0] == 0f) tracking[0] = false;
                        return false;
                    }
                    if (dy > slop) {
                        float adjusted = Math.min(maxPull, (dy - slop) * 0.55f);
                        pullDist[0] = adjusted;
                        ptrIndicator.setVisibility(View.VISIBLE);
                        ptrIndicator.setTranslationY(adjusted + dp(56));
                        float progress = Math.min(1f, adjusted / threshold);
                        ptrIndicator.setRotation(progress * 270f);
                        GradientDrawable bg = (GradientDrawable) ptrIndicator.getBackground();
                        if (adjusted >= threshold) {
                            bg.setColor(Color.parseColor("#10B981"));
                            ptrIndicator.setTextColor(Color.WHITE);
                        } else {
                            bg.setColor(Color.WHITE);
                            ptrIndicator.setTextColor(Color.parseColor("#0F172A"));
                        }
                    }
                    return false;
                }
                if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
                    boolean shouldReload = tracking[0] && pullDist[0] >= threshold && action == MotionEvent.ACTION_UP;
                    tracking[0] = false;
                    pullDist[0] = 0f;
                    if (shouldReload) {
                        ptrRefreshing = true;
                        ptrIndicator.setVisibility(View.VISIBLE);
                        ptrIndicator.setTranslationY(dp(64));
                        GradientDrawable bg = (GradientDrawable) ptrIndicator.getBackground();
                        bg.setColor(Color.parseColor("#10B981"));
                        ptrIndicator.setTextColor(Color.WHITE);
                        ptrIndicator.animate().rotationBy(720f).setDuration(900).start();
                        hideErrorBanner();
                        NativeTab activeTab = getActiveTab();
                        String cur = wv.getUrl();
                        if (activeTab != null && TextUtils.isEmpty(cur) && !TextUtils.isEmpty(lastFailedUrl)) {
                            loadUrlForTab(activeTab, lastFailedUrl);
                        } else if (activeTab != null && !TextUtils.isEmpty(cur)) {
                            loadUrlForTab(activeTab, convertUrlForDesktopSite(cur, activeTab.desktopSite));
                        } else {
                            wv.reload();
                        }
                        mainHandler.postDelayed(new Runnable() {
                            @Override
                            public void run() {
                                hidePtrIndicator();
                            }
                        }, 1400);
                    } else {
                        hidePtrIndicator();
                    }
                }
                return false;
            }
        });
    }

    private void hidePtrIndicator() {
        ptrRefreshing = false;
        if (ptrIndicator != null) {
            ptrIndicator.animate().cancel();
            ptrIndicator.setTranslationY(0f);
            ptrIndicator.setRotation(0f);
            ptrIndicator.setVisibility(View.GONE);
        }
    }

    private void showErrorBanner(String title, String detail) {
        if (errorBanner == null) return;
        errorTitleTv.setText(title);
        errorDetailTv.setText(detail);
        errorBanner.setVisibility(View.VISIBLE);
    }

    private void hideErrorBanner() {
        if (errorBanner != null) errorBanner.setVisibility(View.GONE);
    }

    private void dismissActiveMenu() {
        if (activeMenuPopup != null) {
            try {
                activeMenuPopup.dismiss();
            } catch (Exception ignored) {}
            activeMenuPopup = null;
        }
    }

    private LinearLayout makeSwitchTrack(boolean checked) {
        LinearLayout track = new LinearLayout(this);
        track.setGravity(checked ? Gravity.END | Gravity.CENTER_VERTICAL : Gravity.START | Gravity.CENTER_VERTICAL);
        track.setPadding(dp(3), dp(3), dp(3), dp(3));
        GradientDrawable trackBg = new GradientDrawable();
        trackBg.setCornerRadius(dp(14));
        trackBg.setColor(checked ? Color.parseColor("#10B981") : Color.parseColor("#52525B"));
        track.setBackground(trackBg);
        View thumb = new View(this);
        GradientDrawable thumbBg = new GradientDrawable();
        thumbBg.setShape(GradientDrawable.OVAL);
        thumbBg.setColor(Color.WHITE);
        thumb.setBackground(thumbBg);
        track.addView(thumb, new LinearLayout.LayoutParams(dp(20), dp(20)));
        return track;
    }

    private void updateSwitchVisual(LinearLayout track, boolean checked) {
        track.setGravity(checked ? Gravity.END | Gravity.CENTER_VERTICAL : Gravity.START | Gravity.CENTER_VERTICAL);
        GradientDrawable trackBg = new GradientDrawable();
        trackBg.setCornerRadius(dp(14));
        trackBg.setColor(checked ? Color.parseColor("#10B981") : Color.parseColor("#52525B"));
        track.setBackground(trackBg);
    }

    private View makeMenuDivider() {
        View d = new View(this);
        d.setBackgroundColor(Color.parseColor("#33FFFFFF"));
        return d;
    }

    private LinearLayout makeMenuActionRow(String label, final Runnable onClick) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(16), dp(13), dp(16), dp(13));
        TextView tv = new TextView(this);
        tv.setText(label);
        tv.setTextColor(Color.WHITE);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        row.addView(tv, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        row.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dismissActiveMenu();
                onClick.run();
            }
        });
        return row;
    }

    private void updateMenuButtonHighlight() {
        if (menuBtnRef == null) return;
        if (autoClickerRunning) {
            menuBtnRef.setTextColor(Color.parseColor("#C084FC"));
            GradientDrawable activeBg = new GradientDrawable();
            activeBg.setShape(GradientDrawable.OVAL);
            activeBg.setColor(Color.parseColor("#339333EA"));
            menuBtnRef.setBackground(activeBg);
        } else {
            menuBtnRef.setTextColor(Color.WHITE);
            menuBtnRef.setBackground(new ColorDrawable(Color.TRANSPARENT));
        }
    }

    private LinearLayout makeDarkMenuRow(String iconGlyph, String iconColorHex, String label,
                                         String badgeText, String badgeTextHex, String badgeBgHex,
                                         final boolean closeOnClick, final Runnable onClick) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(14), dp(11), dp(14), dp(11));

        TextView icon = new TextView(this);
        icon.setText(iconGlyph);
        icon.setTextColor(Color.parseColor(iconColorHex));
        icon.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        icon.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(dp(22), dp(22));
        iconLp.setMargins(0, 0, dp(10), 0);
        row.addView(icon, iconLp);

        TextView tv = new TextView(this);
        tv.setText(label);
        tv.setTextColor(Color.parseColor("#E4E4E7"));
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        row.addView(tv, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        if (!TextUtils.isEmpty(badgeText)) {
            TextView badge = new TextView(this);
            badge.setText(badgeText);
            badge.setTextColor(Color.parseColor(badgeTextHex));
            badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f);
            badge.setTypeface(Typeface.DEFAULT_BOLD);
            badge.setPadding(dp(7), dp(2), dp(7), dp(2));
            GradientDrawable bBg = new GradientDrawable();
            bBg.setCornerRadius(dp(8));
            bBg.setColor(Color.parseColor(badgeBgHex));
            badge.setBackground(bBg);
            row.addView(badge);
        }

        row.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (closeOnClick) dismissActiveMenu();
                if (onClick != null) onClick.run();
            }
        });
        return row;
    }

    private void showBrowserMenu(View anchor) {
        dismissActiveMenu();
        final String currentUrl = getActiveUrl();
        final String currentTitle = (activeTabIndex >= 0 && activeTabIndex < tabs.size())
                ? tabs.get(activeTabIndex).title : currentUrl;
        final boolean bookmarked = isBookmarked(currentUrl);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setCornerRadius(dp(18));
        cardBg.setColor(Color.parseColor("#23222B"));
        cardBg.setStroke(dp(1), Color.parseColor("#383647"));
        card.setBackground(cardBg);

        // 1. Auto Clicker (top featured row with live status)
        final String acStatus = autoClickerRunning ? "Running" : (autoClickerPanelVisible ? "Open" : "Off");
        final String acTextColor = autoClickerRunning ? "#C084FC" : (autoClickerPanelVisible ? "#E4E4E7" : "#A1A1AA");
        final String acBgColor = autoClickerRunning ? "#339333EA" : "#2E2D38";
        card.addView(makeDarkMenuRow("◎", autoClickerRunning ? "#C084FC" : "#A1A1AA",
                "Auto Clicker", acStatus, acTextColor, acBgColor, true, new Runnable() {
                    @Override
                    public void run() {
                        if (autoClickerPanelVisible && !autoClickerRunning) {
                            hideAutoClickerOverlay();
                        } else {
                            showAutoClickerOverlay();
                        }
                    }
                }));
        card.addView(makeMenuDivider(), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));

        // 2. New Tab
        card.addView(makeDarkMenuRow("+", "#E4E4E7", "New Tab", "", "#FFFFFF", "#000000", true, new Runnable() {
            @Override
            public void run() {
                openUrlInBrowser("https://www.google.com/", true);
            }
        }));

        // 3. Bookmarks
        card.addView(makeDarkMenuRow(bookmarked ? "★" : "☆", "#C084FC", "Bookmarks",
                bookmarked ? "Saved" : "", "#C084FC", "#339333EA", true, new Runnable() {
                    @Override
                    public void run() {
                        showBookmarksDialog();
                    }
                }));

        // 4. History
        card.addView(makeDarkMenuRow("↺", "#CBD5E1", "History", "", "#FFFFFF", "#000000", true, new Runnable() {
            @Override
            public void run() {
                showHistoryDialog();
            }
        }));

        // 5. Chrome-style per-tab "Desktop site" checkbox (purple accent)
        final NativeTab menuActiveTab = getActiveTab();
        final boolean activeIsDesktop = menuActiveTab != null && menuActiveTab.desktopSite;
        LinearLayout desktopRow = new LinearLayout(this);
        desktopRow.setOrientation(LinearLayout.HORIZONTAL);
        desktopRow.setGravity(Gravity.CENTER_VERTICAL);
        desktopRow.setPadding(dp(14), dp(11), dp(14), dp(11));
        TextView dIcon = new TextView(this);
        dIcon.setText("▣");
        dIcon.setTextColor(Color.parseColor(activeIsDesktop ? "#C084FC" : "#CBD5E1"));
        dIcon.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        dIcon.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams dIconLp = new LinearLayout.LayoutParams(dp(22), dp(22));
        dIconLp.setMargins(0, 0, dp(10), 0);
        desktopRow.addView(dIcon, dIconLp);
        TextView dLabel = new TextView(this);
        dLabel.setText("Desktop site");
        dLabel.setTextColor(Color.parseColor("#E4E4E7"));
        dLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        dLabel.setTypeface(Typeface.DEFAULT_BOLD);
        desktopRow.addView(dLabel, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView desktopCheck = new TextView(this);
        desktopCheck.setText(activeIsDesktop ? "✓" : "");
        desktopCheck.setTextColor(Color.WHITE);
        desktopCheck.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        desktopCheck.setTypeface(Typeface.DEFAULT_BOLD);
        desktopCheck.setGravity(Gravity.CENTER);
        GradientDrawable cbBg = new GradientDrawable();
        cbBg.setCornerRadius(dp(5));
        if (activeIsDesktop) {
            cbBg.setColor(Color.parseColor("#9333EA"));
            cbBg.setStroke(dp(2), Color.parseColor("#C084FC"));
        } else {
            cbBg.setColor(Color.TRANSPARENT);
            cbBg.setStroke(dp(2), Color.parseColor("#71717A"));
        }
        desktopCheck.setBackground(cbBg);
        desktopRow.addView(desktopCheck, new LinearLayout.LayoutParams(dp(20), dp(20)));
        desktopRow.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dismissActiveMenu();
                toggleActiveTabDesktopSite(!activeIsDesktop, true);
            }
        });
        card.addView(desktopRow);

        // 6. Pull down to refresh (On / Off emerald pill badge)
        LinearLayout ptrRow = new LinearLayout(this);
        ptrRow.setOrientation(LinearLayout.HORIZONTAL);
        ptrRow.setGravity(Gravity.CENTER_VERTICAL);
        ptrRow.setPadding(dp(14), dp(11), dp(14), dp(11));
        TextView pIcon = new TextView(this);
        pIcon.setText("↻");
        pIcon.setTextColor(Color.parseColor(pullToRefreshEnabled ? "#34D399" : "#A1A1AA"));
        pIcon.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        pIcon.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams pIconLp = new LinearLayout.LayoutParams(dp(22), dp(22));
        pIconLp.setMargins(0, 0, dp(10), 0);
        ptrRow.addView(pIcon, pIconLp);
        TextView pLabel = new TextView(this);
        pLabel.setText("Pull down to refresh");
        pLabel.setTextColor(Color.parseColor("#E4E4E7"));
        pLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        pLabel.setTypeface(Typeface.DEFAULT_BOLD);
        ptrRow.addView(pLabel, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        final TextView ptrBadge = new TextView(this);
        ptrBadge.setText(pullToRefreshEnabled ? "On" : "Off");
        ptrBadge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f);
        ptrBadge.setTypeface(Typeface.DEFAULT_BOLD);
        ptrBadge.setPadding(dp(8), dp(2), dp(8), dp(2));
        ptrBadge.setTextColor(Color.parseColor(pullToRefreshEnabled ? "#34D399" : "#A1A1AA"));
        GradientDrawable ptrBadgeBg = new GradientDrawable();
        ptrBadgeBg.setCornerRadius(dp(8));
        ptrBadgeBg.setColor(Color.parseColor(pullToRefreshEnabled ? "#2610B981" : "#2E2D38"));
        ptrBadge.setBackground(ptrBadgeBg);
        ptrRow.addView(ptrBadge);
        ptrRow.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                setPullToRefreshEnabled(!pullToRefreshEnabled, true);
                ptrBadge.setText(pullToRefreshEnabled ? "On" : "Off");
                ptrBadge.setTextColor(Color.parseColor(pullToRefreshEnabled ? "#34D399" : "#A1A1AA"));
                GradientDrawable nextBg = new GradientDrawable();
                nextBg.setCornerRadius(dp(8));
                nextBg.setColor(Color.parseColor(pullToRefreshEnabled ? "#2610B981" : "#2E2D38"));
                ptrBadge.setBackground(nextBg);
            }
        });
        card.addView(ptrRow);

        // 7. Status bar position (Up (Top) / Down (Bottom))
        card.addView(makeDarkMenuRow("↕", "#C084FC", "Status bar position",
                navBottom ? "Down (Bottom)" : "Up (Top)", "#C4B5FD", "#2E2D38", true, new Runnable() {
                    @Override
                    public void run() {
                        applyNavPosition(!navBottom, true);
                    }
                }));

        // 8. Find in page (opens Hint Auto-Finder & scan bar)
        card.addView(makeDarkMenuRow("⌕", "#FACC15", "Find in page",
                hintFinderOpen ? "ON" : "", "#0F172A", "#10B981", true, new Runnable() {
                    @Override
                    public void run() {
                        openHintFinderAndScan();
                    }
                }));

        card.addView(makeMenuDivider(), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));

        // Bookmark current page quick action
        card.addView(makeDarkMenuRow(bookmarked ? "−" : "+", "#A1A1AA",
                bookmarked ? "Remove Bookmark" : "Bookmark this page", "", "#FFFFFF", "#000000", true, new Runnable() {
                    @Override
                    public void run() {
                        toggleBookmark(currentUrl, currentTitle);
                    }
                }));

        // Continue with Google (secure Chrome Custom Tab)
        LinearLayout googleWrap = new LinearLayout(this);
        googleWrap.setPadding(dp(12), dp(8), dp(12), dp(8));
        LinearLayout googleBtn = new LinearLayout(this);
        googleBtn.setOrientation(LinearLayout.HORIZONTAL);
        googleBtn.setGravity(Gravity.CENTER);
        googleBtn.setPadding(dp(12), dp(9), dp(12), dp(9));
        GradientDrawable gBg = new GradientDrawable();
        gBg.setCornerRadius(dp(10));
        gBg.setColor(Color.parseColor("#2E2C38"));
        gBg.setStroke(dp(1), Color.parseColor("#444254"));
        googleBtn.setBackground(gBg);

        TextView gBadge = new TextView(this);
        gBadge.setText("G");
        gBadge.setTextColor(Color.parseColor("#4285F4"));
        gBadge.setTypeface(Typeface.DEFAULT_BOLD);
        gBadge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        gBadge.setGravity(Gravity.CENTER);
        GradientDrawable badgeBg = new GradientDrawable();
        badgeBg.setCornerRadius(dp(4));
        badgeBg.setColor(Color.WHITE);
        gBadge.setBackground(badgeBg);
        LinearLayout.LayoutParams badgeLp = new LinearLayout.LayoutParams(dp(22), dp(22));
        badgeLp.setMargins(0, 0, dp(9), 0);
        googleBtn.addView(gBadge, badgeLp);

        TextView gLabel = new TextView(this);
        gLabel.setText("Continue with Google");
        gLabel.setTextColor(Color.WHITE);
        gLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        gLabel.setTypeface(Typeface.DEFAULT_BOLD);
        googleBtn.addView(gLabel);
        googleBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dismissActiveMenu();
                Toast.makeText(MainActivity.this, "Opening Google Sign-In in Custom Tab...", Toast.LENGTH_SHORT).show();
                openGoogleSignInInSameFlow(PAGE_ONE_URL);
            }
        });
        googleWrap.addView(googleBtn, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        card.addView(googleWrap);

        // Notepad (1–100)
        card.addView(makeDarkMenuRow("✎", "#38BDF8", "Notepad (1–100)", "", "#FFFFFF", "#000000", true, new Runnable() {
            @Override
            public void run() {
                showNotepadDialog();
            }
        }));

        // Themes & Customize (30)
        LinearLayout themeRow = new LinearLayout(this);
        themeRow.setOrientation(LinearLayout.HORIZONTAL);
        themeRow.setGravity(Gravity.CENTER_VERTICAL);
        themeRow.setPadding(dp(14), dp(10), dp(14), dp(10));
        TextView themeIcon = new TextView(this);
        themeIcon.setText("◉");
        themeIcon.setTextColor(Color.parseColor(BROWSER_THEMES[themeIndex][4]));
        themeIcon.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        themeIcon.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams tIconLp = new LinearLayout.LayoutParams(dp(22), dp(22));
        tIconLp.setMargins(0, 0, dp(10), 0);
        themeRow.addView(themeIcon, tIconLp);
        LinearLayout themeTextCol = new LinearLayout(this);
        themeTextCol.setOrientation(LinearLayout.VERTICAL);
        TextView themeTitle = new TextView(this);
        themeTitle.setText("Themes & Customize (30)");
        themeTitle.setTextColor(Color.parseColor("#E4E4E7"));
        themeTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        themeTitle.setTypeface(Typeface.DEFAULT_BOLD);
        themeTextCol.addView(themeTitle);
        TextView themeSub = new TextView(this);
        themeSub.setText(BROWSER_THEMES[themeIndex][1]);
        themeSub.setTextColor(Color.parseColor("#A1A1AA"));
        themeSub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f);
        themeTextCol.addView(themeSub);
        themeRow.addView(themeTextCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        View themeDot = new View(this);
        GradientDrawable dotBg = new GradientDrawable();
        dotBg.setShape(GradientDrawable.OVAL);
        dotBg.setColor(Color.parseColor(BROWSER_THEMES[themeIndex][4]));
        dotBg.setStroke(dp(1), Color.WHITE);
        themeDot.setBackground(dotBg);
        themeRow.addView(themeDot, new LinearLayout.LayoutParams(dp(16), dp(16)));
        themeRow.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dismissActiveMenu();
                showThemesDialog();
            }
        });
        card.addView(themeRow);

        // Zoom stepper
        LinearLayout zoomRow = new LinearLayout(this);
        zoomRow.setOrientation(LinearLayout.HORIZONTAL);
        zoomRow.setGravity(Gravity.CENTER_VERTICAL);
        zoomRow.setPadding(dp(14), dp(8), dp(12), dp(8));
        TextView zIcon = new TextView(this);
        zIcon.setText("⊕");
        zIcon.setTextColor(Color.parseColor("#60A5FA"));
        zIcon.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        zIcon.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams zIconLp = new LinearLayout.LayoutParams(dp(22), dp(22));
        zIconLp.setMargins(0, 0, dp(10), 0);
        zoomRow.addView(zIcon, zIconLp);
        TextView zLabel = new TextView(this);
        zLabel.setText("Zoom");
        zLabel.setTextColor(Color.parseColor("#E4E4E7"));
        zLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        zLabel.setTypeface(Typeface.DEFAULT_BOLD);
        zoomRow.addView(zLabel, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        final TextView zoomVal = new TextView(this);
        zoomVal.setText(pageZoom + "%");
        zoomVal.setTextColor(Color.WHITE);
        zoomVal.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        zoomVal.setTypeface(Typeface.DEFAULT_BOLD);
        zoomVal.setGravity(Gravity.CENTER);
        zoomVal.setPadding(dp(6), 0, dp(6), 0);

        TextView minusBtn = new TextView(this);
        minusBtn.setText("−");
        minusBtn.setTextColor(Color.WHITE);
        minusBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        minusBtn.setGravity(Gravity.CENTER);
        minusBtn.setPadding(dp(10), dp(4), dp(10), dp(4));
        minusBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                setPageZoom(pageZoom - 10, true);
                zoomVal.setText(pageZoom + "%");
            }
        });

        TextView plusBtn = new TextView(this);
        plusBtn.setText("+");
        plusBtn.setTextColor(Color.WHITE);
        plusBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        plusBtn.setGravity(Gravity.CENTER);
        plusBtn.setPadding(dp(10), dp(4), dp(10), dp(4));
        plusBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                setPageZoom(pageZoom + 10, true);
                zoomVal.setText(pageZoom + "%");
            }
        });

        zoomRow.addView(minusBtn);
        zoomRow.addView(zoomVal);
        zoomRow.addView(plusBtn);
        card.addView(zoomRow);

        card.addView(makeMenuDivider(), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));

        card.addView(makeDarkMenuRow("⛶", "#A1A1AA",
                fullScreenMode ? "Exit Full Screen" : "Full-Screen Mode", "", "#FFFFFF", "#000000", true, new Runnable() {
                    @Override
                    public void run() {
                        setFullScreen(!fullScreenMode);
                    }
                }));

        if (!isAuthOrCallbackUrlString(currentUrl)) {
            card.addView(makeDarkMenuRow("↗", "#A1A1AA", "Open in Chrome Custom Tab", "", "#FFFFFF", "#000000", true, new Runnable() {
                @Override
                public void run() {
                    if (!TextUtils.isEmpty(currentUrl)) {
                        openInCustomTabInternal(currentUrl);
                    }
                }
            }));
        }

        card.addView(makeDarkMenuRow("⌂", "#A1A1AA", "R2Y2 Homepage & Tools", "", "#FFFFFF", "#000000", true, new Runnable() {
            @Override
            public void run() {
                closeBrowserOverlay();
            }
        }));

        ScrollView scroller = new ScrollView(this);
        scroller.addView(card, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        int maxH = (int) (getResources().getDisplayMetrics().heightPixels * 0.78f);
        PopupWindow popup = new PopupWindow(scroller, dp(282), ViewGroup.LayoutParams.WRAP_CONTENT, true);
        popup.setOutsideTouchable(true);
        popup.setFocusable(true);
        popup.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            popup.setElevation(dp(16));
        }
        scroller.measure(
                View.MeasureSpec.makeMeasureSpec(dp(282), View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(maxH, View.MeasureSpec.AT_MOST)
        );
        if (scroller.getMeasuredHeight() > maxH) {
            popup.setHeight(maxH);
        }
        activeMenuPopup = popup;
        if (navBottom) {
            popup.showAtLocation(browserOverlay, Gravity.BOTTOM | Gravity.END, dp(10), dp(96));
        } else {
            popup.showAsDropDown(anchor, -dp(248), dp(6));
        }
    }

    private void applyNavPosition(boolean bottom, boolean notifyWebUi) {
        navBottom = bottom;
        prefs.edit().putBoolean(KEY_NAV_BOTTOM, bottom).apply();
        if (browserOverlay != null && tabStripScroll != null && browserToolbar != null && progressBar != null
                && hintFinderBar != null && errorBanner != null && browserTabWrapper != null && authHintBar != null) {
            browserOverlay.removeAllViews();
            if (bottom) {
                browserOverlay.addView(errorBanner, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
                browserOverlay.addView(browserTabWrapper, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
                browserOverlay.addView(authHintBar, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
                browserOverlay.addView(hintFinderBar, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
                browserOverlay.addView(progressBar, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));
                browserOverlay.addView(browserToolbar, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, dp(48)));
                browserOverlay.addView(tabStripScroll, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, dp(40)));
            } else {
                browserOverlay.addView(tabStripScroll, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, dp(40)));
                browserOverlay.addView(browserToolbar, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, dp(48)));
                browserOverlay.addView(progressBar, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));
                browserOverlay.addView(hintFinderBar, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
                browserOverlay.addView(errorBanner, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
                browserOverlay.addView(browserTabWrapper, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
                browserOverlay.addView(authHintBar, new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            }
        }
        if (notifyWebUi) {
            Toast.makeText(this, bottom ? "Navigation moved to bottom" : "Navigation moved to top", Toast.LENGTH_SHORT).show();
            if (appWebView != null) {
                appWebView.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('r2y2:nav-position',{detail:{bottom:" + (bottom ? "true" : "false") + "}}));",
                        null
                );
            }
        }
    }

    private void setPageZoom(int nextZoom, boolean notifyWebUi) {
        int clamped = Math.max(50, Math.min(200, Math.round(nextZoom / 10f) * 10));
        pageZoom = clamped;
        prefs.edit().putInt(KEY_PAGE_ZOOM, clamped).apply();
        for (int i = 0; i < tabs.size(); i++) {
            tabs.get(i).webView.getSettings().setTextZoom(clamped);
        }
        if (notifyWebUi && appWebView != null) {
            appWebView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('r2y2:page-zoom',{detail:{zoom:" + clamped + "}}));",
                    null
            );
        }
    }

    private void toggleActiveTabDesktopSite(boolean enabled, boolean showToast) {
        NativeTab tab = getActiveTab();
        if (tab == null || tab.webView == null) return;

        tab.desktopSite = enabled;
        applyDesktopSiteToTab(tab);

        String cur = TextUtils.isEmpty(tab.webView.getUrl()) ? tab.url : tab.webView.getUrl();
        if (!TextUtils.isEmpty(cur)) {
            String target = convertUrlForDesktopSite(cur, enabled);
            tab.url = target;
            tab.webView.clearCache(false);
            loadUrlForTab(tab, target);
        }

        renderTabStrip();
        if (showToast) {
            Toast.makeText(this,
                    enabled ? "Desktop site ON (this tab)" : "Mobile site ON (this tab)",
                    Toast.LENGTH_SHORT).show();
        }
    }

    private void setPullToRefreshEnabled(boolean enabled, boolean notifyWebUi) {
        pullToRefreshEnabled = enabled;
        prefs.edit().putBoolean(KEY_PULL_TO_REFRESH, enabled).apply();
        if (!enabled) hidePtrIndicator();
        if (notifyWebUi) {
            Toast.makeText(this, enabled ? "Pull to refresh ON" : "Pull to refresh OFF", Toast.LENGTH_SHORT).show();
            if (appWebView != null) {
                appWebView.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('r2y2:pull-to-refresh',{detail:{enabled:" + (enabled ? "true" : "false") + "}}));",
                        null
                );
            }
        }
    }

    private void applyActiveTheme() {
        String[] theme = BROWSER_THEMES[themeIndex];
        int bgColor = Color.parseColor(theme[2]);
        int chromeColor = Color.parseColor(theme[3]);
        int accentColor = Color.parseColor(theme[4]);
        if (browserOverlay != null) browserOverlay.setBackgroundColor(bgColor);
        if (tabStripScroll != null) tabStripScroll.setBackgroundColor(bgColor);
        if (browserToolbar != null) browserToolbar.setBackgroundColor(chromeColor);
        if (goBtnRef != null) {
            GradientDrawable goBg = new GradientDrawable();
            goBg.setCornerRadius(dp(15));
            goBg.setColor(accentColor);
            goBtnRef.setBackground(goBg);
        }
        if (progressBar != null) {
            LayerDrawable ld = new LayerDrawable(new android.graphics.drawable.Drawable[]{
                    new ColorDrawable(bgColor),
                    new ClipDrawable(new ColorDrawable(accentColor), Gravity.START, ClipDrawable.HORIZONTAL)
            });
            ld.setId(0, android.R.id.background);
            ld.setId(1, android.R.id.progress);
            progressBar.setProgressDrawable(ld);
        }
        renderTabStrip();
    }

    private void showThemesDialog() {
        final String[] names = new String[BROWSER_THEMES.length];
        for (int i = 0; i < BROWSER_THEMES.length; i++) {
            names[i] = (i == themeIndex ? "● " : "○ ") + BROWSER_THEMES[i][1];
        }
        new AlertDialog.Builder(this)
                .setTitle("Themes & Customize (30)")
                .setItems(names, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        themeIndex = which;
                        prefs.edit().putInt(KEY_THEME_INDEX, which).apply();
                        applyActiveTheme();
                        Toast.makeText(MainActivity.this, "Theme: " + BROWSER_THEMES[which][1], Toast.LENGTH_SHORT).show();
                    }
                })
                .setNegativeButton("Close", null)
                .show();
    }

    // ---- HINT AUTO-FINDER (Red Underline) ----

    private LinearLayout buildHintFinderBar() {
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.VERTICAL);
        bar.setBackgroundColor(Color.parseColor("#1A1710"));
        bar.setPadding(dp(10), dp(8), dp(10), dp(8));

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView bulb = new TextView(this);
        bulb.setText("💡");
        bulb.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        bulb.setPadding(0, 0, dp(6), 0);
        topRow.addView(bulb);

        hintQueryInput = new EditText(this);
        hintQueryInput.setSingleLine(true);
        hintQueryInput.setHint("Paste Hint or search text…");
        hintQueryInput.setHintTextColor(Color.parseColor("#A39C82"));
        hintQueryInput.setTextColor(Color.WHITE);
        hintQueryInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        hintQueryInput.setImeOptions(EditorInfo.IME_ACTION_SEARCH);
        hintQueryInput.setPadding(dp(8), dp(5), dp(8), dp(5));
        GradientDrawable inBg = new GradientDrawable();
        inBg.setCornerRadius(dp(8));
        inBg.setColor(Color.parseColor("#0E0C08"));
        inBg.setStroke(dp(1), Color.parseColor("#EAB308"));
        hintQueryInput.setBackground(inBg);
        hintQueryInput.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override
            public boolean onEditorAction(TextView v, int actionId, KeyEvent event) {
                if (actionId == EditorInfo.IME_ACTION_SEARCH || actionId == EditorInfo.IME_ACTION_DONE
                        || (event != null && event.getKeyCode() == KeyEvent.KEYCODE_ENTER)) {
                    runHintHighlight(hintQueryInput.getText().toString());
                    return true;
                }
                return false;
            }
        });
        LinearLayout.LayoutParams inLp = new LinearLayout.LayoutParams(0, dp(32), 1f);
        inLp.setMargins(0, 0, dp(6), 0);
        topRow.addView(hintQueryInput, inLp);

        TextView autoBtn = makeHintSmallBtn("Auto", "#FACC15", "#0F172A");
        autoBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                autoDetectAndHighlightHint();
            }
        });
        LinearLayout.LayoutParams aLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(30));
        aLp.setMargins(0, 0, dp(4), 0);
        topRow.addView(autoBtn, aLp);

        TextView findBtn = makeHintSmallBtn("Find", "#EF4444", "#FFFFFF");
        findBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                runHintHighlight(hintQueryInput.getText().toString());
            }
        });
        LinearLayout.LayoutParams fLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(30));
        fLp.setMargins(0, 0, dp(4), 0);
        topRow.addView(findBtn, fLp);

        TextView closeBtn = makeHintSmallBtn("✕", "#3F3A2C", "#FFFFFF");
        closeBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                closeHintFinder();
            }
        });
        topRow.addView(closeBtn, new LinearLayout.LayoutParams(dp(28), dp(30)));
        bar.addView(topRow);

        LinearLayout bottomRow = new LinearLayout(this);
        bottomRow.setOrientation(LinearLayout.HORIZONTAL);
        bottomRow.setGravity(Gravity.CENTER_VERTICAL);
        bottomRow.setPadding(0, dp(5), 0, 0);

        hintStatusTv = new TextView(this);
        hintStatusTv.setText("Ready — scanning page for Hint 1/3…");
        hintStatusTv.setTextColor(Color.parseColor("#FDE047"));
        hintStatusTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        hintStatusTv.setSingleLine(true);
        hintStatusTv.setEllipsize(TextUtils.TruncateAt.END);
        bottomRow.addView(hintStatusTv, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        hintMatchCountTv = new TextView(this);
        hintMatchCountTv.setText("0/0");
        hintMatchCountTv.setTextColor(Color.WHITE);
        hintMatchCountTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        hintMatchCountTv.setTypeface(Typeface.DEFAULT_BOLD);
        hintMatchCountTv.setPadding(dp(6), 0, dp(6), 0);
        bottomRow.addView(hintMatchCountTv);

        TextView prevBtn = makeHintSmallBtn("▲", "#2C281E", "#FFFFFF");
        prevBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                stepHintHighlight(-1);
            }
        });
        LinearLayout.LayoutParams pLp = new LinearLayout.LayoutParams(dp(28), dp(24));
        pLp.setMargins(0, 0, dp(4), 0);
        bottomRow.addView(prevBtn, pLp);

        TextView nextBtn = makeHintSmallBtn("▼", "#2C281E", "#FFFFFF");
        nextBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                stepHintHighlight(1);
            }
        });
        bottomRow.addView(nextBtn, new LinearLayout.LayoutParams(dp(28), dp(24)));
        bar.addView(bottomRow);
        return bar;
    }

    private TextView makeHintSmallBtn(String text, String bgHex, String fgHex) {
        TextView btn = new TextView(this);
        btn.setText(text);
        btn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setGravity(Gravity.CENTER);
        btn.setTextColor(Color.parseColor(fgHex));
        btn.setPadding(dp(8), dp(2), dp(8), dp(2));
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(dp(7));
        bg.setColor(Color.parseColor(bgHex));
        btn.setBackground(bg);
        return btn;
    }

    private void openHintFinderAndScan() {
        hintFinderOpen = true;
        if (hintFinderBar != null) hintFinderBar.setVisibility(View.VISIBLE);
        autoDetectAndHighlightHint();
    }

    private void closeHintFinder() {
        hintFinderOpen = false;
        if (hintFinderBar != null) hintFinderBar.setVisibility(View.GONE);
        WebView wv = getActiveWebView();
        if (wv != null) {
            wv.evaluateJavascript(
                    "(function(){var m=document.querySelectorAll('mark[data-r2y2-hint-mark=\"true\"]');for(var i=0;i<m.length;i++){var p=m[i].parentNode;if(p){p.replaceChild(document.createTextNode(m[i].textContent||''),m[i]);p.normalize();}}window.__r2y2HintIdx=0;})();",
                    null
            );
        }
    }

    private String extractBestHintPhrase(String rawInput) {
        if (TextUtils.isEmpty(rawInput)) return "";
        String cleaned = rawInput.trim();
        Pattern[] quotePats = new Pattern[]{
                Pattern.compile("\"([^\"]+)\""),
                Pattern.compile("\u201C([^\u201D]+)\u201D"),
                Pattern.compile("\u00AB([^\u00BB]+)\u00BB"),
                Pattern.compile("(?<=^|[\\s(])['\u2018]([^'\u2019]{2,})['\u2019]")
        };
        for (Pattern p : quotePats) {
            Matcher m = p.matcher(cleaned);
            if (m.find()) {
                String q = m.group(1);
                if (q != null) {
                    q = q.replaceAll("\\s+", " ").replaceAll("^[.\\u2026\\s]+|[.\\u2026\\s]+$", "").trim();
                    if (!q.isEmpty()) return q;
                }
            }
        }
        return cleaned.replaceAll("^[.\\u2026\\s]+|[.\\u2026\\s]+$", "").trim();
    }

    private void autoDetectAndHighlightHint() {
        final WebView wv = getActiveWebView();
        if (wv == null) return;
        String js = "(function(){"
                + "var hintRe=/\\bHint\\s*\\d+\\s*\\/\\s*\\d+\\b/i;"
                + "var qRe=[/\"([^\"]+)\"/,/\\u201C([^\\u201D]+)\\u201D/,/\\u00AB([^\\u00BB]+)\\u00BB/,/(?:^|[\\s(])['\\u2018]([^'\\u2019]{2,})['\\u2019]/];"
                + "var els=document.querySelectorAll('div,section,aside,article,p,span');"
                + "for(var i=0;i<els.length;i++){"
                + "var el=els[i];"
                + "var txt=(el.textContent||'').replace(/\\s+/g,' ').trim();"
                + "if(!txt||txt.length>600)continue;"
                + "var lm=txt.match(hintRe);if(!lm)continue;"
                + "for(var j=0;j<qRe.length;j++){"
                + "var qm=txt.match(qRe[j]);"
                + "if(qm&&qm[1]){"
                + "var ph=qm[1].replace(/\\s+/g,' ').replace(/^[.\\u2026\\s]+|[.\\u2026\\s]+$/g,'').trim();"
                + "if(ph.length>=2){return JSON.stringify({label:lm[0],phrase:ph});}"
                + "}"
                + "}"
                + "}"
                + "return '';"
                + "})();";
        wv.evaluateJavascript(js, new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                try {
                    if (TextUtils.isEmpty(value) || "null".equals(value)) {
                        if (hintStatusTv != null) hintStatusTv.setText("No Hint X/Y box found — type or paste phrase above.");
                        return;
                    }
                    String unquoted = new JSONArray("[" + value + "]").getString(0);
                    if (TextUtils.isEmpty(unquoted)) {
                        if (hintStatusTv != null) hintStatusTv.setText("No Hint X/Y box found — type or paste phrase above.");
                        return;
                    }
                    JSONObject obj = new JSONObject(unquoted);
                    String label = obj.optString("label", "Hint");
                    String phrase = obj.optString("phrase", "");
                    if (!TextUtils.isEmpty(phrase)) {
                        if (hintQueryInput != null) hintQueryInput.setText(phrase);
                        if (hintStatusTv != null) hintStatusTv.setText("Detected " + label + " → \"" + phrase + "\"");
                        runHintHighlight(phrase);
                    }
                } catch (Exception e) {
                    if (hintStatusTv != null) hintStatusTv.setText("Type or paste phrase to highlight.");
                }
            }
        });
    }

    private void runHintHighlight(String rawInput) {
        final WebView wv = getActiveWebView();
        if (wv == null) return;
        final String phrase = extractBestHintPhrase(rawInput);
        if (TextUtils.isEmpty(phrase)) {
            if (hintStatusTv != null) hintStatusTv.setText("Enter text or a Hint quote to highlight.");
            if (hintMatchCountTv != null) hintMatchCountTv.setText("0/0");
            return;
        }
        String quoted = JSONObject.quote(phrase);
        String js = "(function(q){"
                + "var old=document.querySelectorAll('mark[data-r2y2-hint-mark=\"true\"]');"
                + "for(var i=0;i<old.length;i++){var p=old[i].parentNode;if(p){p.replaceChild(document.createTextNode(old[i].textContent||''),old[i]);p.normalize();}}"
                + "var ql=q.toLowerCase();var skip={SCRIPT:1,STYLE:1,TEXTAREA:1,INPUT:1,SELECT:1,OPTION:1,NOSCRIPT:1,SVG:1};"
                + "var hintRe=/\\bHint\\s*\\d+\\s*\\/\\s*\\d+\\b/i;"
                + "function inHintBox(el){var cur=el;for(var d=0;cur&&d<6;d++){var t=(cur.textContent||'');if(t.length<450&&hintRe.test(t)&&cur.tagName!=='BODY')return true;cur=cur.parentElement;}return false;}"
                + "var nodes=[];"
                + "var w=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT,{"
                + "acceptNode:function(n){var pe=n.parentElement;if(!pe||skip[pe.tagName]||!n.nodeValue||!n.nodeValue.trim())return NodeFilter.FILTER_REJECT;"
                + "if(inHintBox(pe))return NodeFilter.FILTER_REJECT;"
                + "return n.nodeValue.toLowerCase().indexOf(ql)!==-1?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}"
                + "});"
                + "var cur;while((cur=w.nextNode()))nodes.push(cur);"
                + "var marks=[];"
                + "for(var k=0;k<nodes.length;k++){"
                + "var tn=nodes[k];var txt=tn.nodeValue;var lower=txt.toLowerCase();var pos=0;var idx;"
                + "var frag=document.createDocumentFragment();"
                + "while((idx=lower.indexOf(ql,pos))!==-1){"
                + "if(idx>pos)frag.appendChild(document.createTextNode(txt.slice(pos,idx)));"
                + "var mk=document.createElement('mark');mk.setAttribute('data-r2y2-hint-mark','true');"
                + "mk.textContent=txt.slice(idx,idx+q.length);"
                + "mk.style.cssText='background:rgba(239,68,68,0.22);color:inherit;border-bottom:4px solid #EF4444;border-radius:3px;padding:0 2px;font-weight:inherit;';"
                + "frag.appendChild(mk);marks.push(mk);pos=idx+q.length;"
                + "}"
                + "if(pos<txt.length)frag.appendChild(document.createTextNode(txt.slice(pos)));"
                + "if(tn.parentNode)tn.parentNode.replaceChild(frag,tn);"
                + "}"
                + "window.__r2y2HintIdx=0;"
                + "if(marks.length>0){"
                + "marks[0].style.background='rgba(239,68,68,0.42)';"
                + "marks[0].style.borderBottom='4px solid #DC2626';"
                + "marks[0].scrollIntoView({behavior:'smooth',block:'center'});"
                + "}"
                + "return String(marks.length);"
                + "})(" + quoted + ");";
        wv.evaluateJavascript(js, new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                int count = 0;
                try {
                    count = Integer.parseInt(value == null ? "0" : value.replace("\"", "").trim());
                } catch (Exception ignored) {}
                if (hintMatchCountTv != null) hintMatchCountTv.setText(count > 0 ? ("1/" + count) : "0/0");
                if (hintStatusTv != null) {
                    hintStatusTv.setText(count > 0
                            ? ("Highlighted \"" + phrase + "\" (" + count + " match" + (count == 1 ? "" : "es") + ")")
                            : ("No match for \"" + phrase + "\" on this page."));
                }
            }
        });
    }

    private void stepHintHighlight(final int delta) {
        final WebView wv = getActiveWebView();
        if (wv == null) return;
        String js = "(function(d){"
                + "var marks=document.querySelectorAll('mark[data-r2y2-hint-mark=\"true\"]');"
                + "if(!marks.length)return '0/0';"
                + "var idx=(window.__r2y2HintIdx||0);"
                + "marks[idx].style.background='rgba(239,68,68,0.22)';"
                + "marks[idx].style.borderBottom='4px solid #EF4444';"
                + "idx=(idx+d+marks.length)%marks.length;"
                + "window.__r2y2HintIdx=idx;"
                + "marks[idx].style.background='rgba(239,68,68,0.42)';"
                + "marks[idx].style.borderBottom='4px solid #DC2626';"
                + "marks[idx].scrollIntoView({behavior:'smooth',block:'center'});"
                + "return (idx+1)+'/'+marks.length;"
                + "})(" + delta + ");";
        wv.evaluateJavascript(js, new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                if (hintMatchCountTv != null && !TextUtils.isEmpty(value)) {
                    hintMatchCountTv.setText(value.replace("\"", ""));
                }
            }
        });
    }

    // ---- NOTEPAD (1–100 numbered rows + clickable new-tab links) ----

    private String[] loadNotepadRows() {
        String[] rows = new String[NOTEPAD_TOTAL_ROWS];
        for (int i = 0; i < NOTEPAD_TOTAL_ROWS; i++) rows[i] = "";
        try {
            String raw = prefs.getString(KEY_NOTEPAD_ROWS_JSON, "");
            if (!TextUtils.isEmpty(raw)) {
                JSONArray arr = new JSONArray(raw);
                for (int i = 0; i < Math.min(NOTEPAD_TOTAL_ROWS, arr.length()); i++) {
                    rows[i] = arr.optString(i, "");
                }
                return rows;
            }
            String legacy = prefs.getString(KEY_NOTEPAD_TEXT, "");
            if (!TextUtils.isEmpty(legacy)) {
                String[] lines = legacy.split("\n");
                for (int i = 0; i < Math.min(NOTEPAD_TOTAL_ROWS, lines.length); i++) {
                    rows[i] = lines[i].replaceFirst("^\\s*\\d+[.)]\\s*", "");
                }
            }
        } catch (Exception ignored) {}
        return rows;
    }

    private void saveNotepadRows(String[] rows) {
        try {
            JSONArray arr = new JSONArray();
            for (int i = 0; i < NOTEPAD_TOTAL_ROWS; i++) {
                arr.put(rows[i] == null ? "" : rows[i]);
            }
            prefs.edit().putString(KEY_NOTEPAD_ROWS_JSON, arr.toString()).apply();
        } catch (Exception ignored) {}
    }

    private String formatNotepadRowsAsText(String[] rows) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < NOTEPAD_TOTAL_ROWS; i++) {
            String val = rows[i] == null ? "" : rows[i].trim();
            if (!val.isEmpty()) {
                if (sb.length() > 0) sb.append('\n');
                sb.append(i + 1).append(". ").append(val);
            }
        }
        return sb.toString();
    }

    private ArrayList<String> extractSafeHttpUrls(String text) {
        ArrayList<String> out = new ArrayList<String>();
        if (TextUtils.isEmpty(text)) return out;
        Pattern urlPat = Pattern.compile(
                "(?:https?://[^\\s<>\"')]+|www\\.[^\\s<>\"')]+|\\b[a-zA-Z0-9-]+(?:\\.[a-zA-Z0-9-]+)+(?:/[^\\s<>\"')]*)?)",
                Pattern.CASE_INSENSITIVE
        );
        Pattern tldPat = Pattern.compile(
                "\\.(com|net|org|io|ai|app|dev|co|me|info|biz|xyz|site|online|shop|store|bd|in|uk|us|gov|edu|tv|gg|cc|ly|to|pro|top|vip|live|cloud|page|link|tech|club|world|news|blog)(/|$|\\?|#|:)",
                Pattern.CASE_INSENSITIVE
        );
        Matcher m = urlPat.matcher(text);
        HashSet<String> seen = new HashSet<String>();
        while (m.find()) {
            String raw = m.group().replaceAll("[.,;:!?)\\]]+$", "");
            if (TextUtils.isEmpty(raw) || raw.contains("@")) continue;
            boolean hasProto = raw.toLowerCase(Locale.US).startsWith("http://")
                    || raw.toLowerCase(Locale.US).startsWith("https://");
            boolean hasWww = raw.toLowerCase(Locale.US).startsWith("www.");
            if (!hasProto && !hasWww && !tldPat.matcher(raw).find()) continue;
            String candidate = hasProto ? raw : ("https://" + raw);
            try {
                Uri u = Uri.parse(candidate);
                String sc = u.getScheme() == null ? "" : u.getScheme().toLowerCase(Locale.US);
                if (!"http".equals(sc) && !"https".equals(sc)) continue;
                String normalized = u.toString();
                if (seen.add(normalized)) out.add(normalized);
            } catch (Exception ignored) {}
        }
        return out;
    }

    private TextView makeLinkChipView(final String url, final AlertDialog dialogRef) {
        String label = url.replaceFirst("^https?://", "");
        if (label.length() > 30) label = label.substring(0, 29) + "…";
        TextView chip = new TextView(this);
        chip.setText("🌐 " + label + " ↗");
        chip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        chip.setTextColor(Color.parseColor("#67E8F9"));
        chip.setPadding(dp(8), dp(4), dp(8), dp(4));
        chip.setSingleLine(true);
        GradientDrawable chipBg = new GradientDrawable();
        chipBg.setCornerRadius(dp(8));
        chipBg.setColor(Color.parseColor("#162834"));
        chipBg.setStroke(dp(1), Color.parseColor("#22D3EE"));
        chip.setBackground(chipBg);
        chip.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    dialogRef.dismiss();
                } catch (Exception ignored) {}
                openUrlInBrowser(url, true, true);
                Toast.makeText(MainActivity.this, "Opening in new tab…", Toast.LENGTH_SHORT).show();
            }
        });
        return chip;
    }

    private void showNotepadDialog() {
        final String[] rows = loadNotepadRows();
        final boolean[] isTextMode = new boolean[]{false};
        final int accentColor = Color.parseColor(BROWSER_THEMES[themeIndex][4]);

        final LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#12101E"));
        root.setPadding(dp(12), dp(12), dp(12), dp(10));

        final AlertDialog dialog = new AlertDialog.Builder(this).create();

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(0, 0, 0, dp(8));

        TextView icon = new TextView(this);
        icon.setText("✎");
        icon.setTextColor(Color.WHITE);
        icon.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        icon.setGravity(Gravity.CENTER);
        GradientDrawable iconBg = new GradientDrawable();
        iconBg.setCornerRadius(dp(8));
        iconBg.setColor(accentColor);
        icon.setBackground(iconBg);
        LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(dp(30), dp(30));
        iconLp.setMargins(0, 0, dp(8), 0);
        header.addView(icon, iconLp);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        TextView titleTv = new TextView(this);
        titleTv.setText("Notepad (1–100)");
        titleTv.setTextColor(Color.WHITE);
        titleTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleCol.addView(titleTv);
        final TextView countTv = new TextView(this);
        countTv.setTextColor(Color.parseColor("#9E9AB8"));
        countTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        titleCol.addView(countTv);
        header.addView(titleCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        final TextView modeRowsBtn = new TextView(this);
        modeRowsBtn.setText("1–100");
        modeRowsBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        modeRowsBtn.setTypeface(Typeface.DEFAULT_BOLD);
        modeRowsBtn.setPadding(dp(10), dp(6), dp(10), dp(6));

        final TextView modeTextBtn = new TextView(this);
        modeTextBtn.setText("Text");
        modeTextBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        modeTextBtn.setTypeface(Typeface.DEFAULT_BOLD);
        modeTextBtn.setPadding(dp(10), dp(6), dp(10), dp(6));

        LinearLayout modeWrap = new LinearLayout(this);
        modeWrap.setOrientation(LinearLayout.HORIZONTAL);
        modeWrap.setPadding(dp(2), dp(2), dp(2), dp(2));
        GradientDrawable modeWrapBg = new GradientDrawable();
        modeWrapBg.setCornerRadius(dp(9));
        modeWrapBg.setColor(Color.parseColor("#0B0A14"));
        modeWrapBg.setStroke(dp(1), Color.parseColor("#2B2640"));
        modeWrap.setBackground(modeWrapBg);
        modeWrap.addView(modeRowsBtn);
        modeWrap.addView(modeTextBtn);
        header.addView(modeWrap);
        root.addView(header);

        final EditText filterEt = new EditText(this);
        filterEt.setSingleLine(true);
        filterEt.setHint("Filter by # (1–100) or text...");
        filterEt.setHintTextColor(Color.parseColor("#7D7898"));
        filterEt.setTextColor(Color.WHITE);
        filterEt.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        filterEt.setPadding(dp(10), dp(7), dp(10), dp(7));
        GradientDrawable filterBg = new GradientDrawable();
        filterBg.setCornerRadius(dp(10));
        filterBg.setColor(Color.parseColor("#0B0A14"));
        filterBg.setStroke(dp(1), Color.parseColor("#2E2A45"));
        filterEt.setBackground(filterBg);
        LinearLayout.LayoutParams filterLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        filterLp.setMargins(0, 0, 0, dp(8));
        root.addView(filterEt, filterLp);

        int listH = (int) (getResources().getDisplayMetrics().heightPixels * 0.50f);
        final ScrollView rowsScroll = new ScrollView(this);
        final LinearLayout rowsList = new LinearLayout(this);
        rowsList.setOrientation(LinearLayout.VERTICAL);
        rowsScroll.addView(rowsList, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        root.addView(rowsScroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, listH));

        final LinearLayout textPanel = new LinearLayout(this);
        textPanel.setOrientation(LinearLayout.VERTICAL);
        textPanel.setVisibility(View.GONE);
        final EditText freeTextEt = new EditText(this);
        freeTextEt.setGravity(Gravity.TOP | Gravity.START);
        freeTextEt.setHint("Write notes or paste links here…");
        freeTextEt.setHintTextColor(Color.parseColor("#7D7898"));
        freeTextEt.setTextColor(Color.WHITE);
        freeTextEt.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        freeTextEt.setPadding(dp(12), dp(10), dp(12), dp(10));
        freeTextEt.setBackground(filterBg);
        textPanel.addView(freeTextEt, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        final HorizontalScrollView textLinksScroll = new HorizontalScrollView(this);
        textLinksScroll.setHorizontalScrollBarEnabled(false);
        final LinearLayout textLinksRow = new LinearLayout(this);
        textLinksRow.setOrientation(LinearLayout.HORIZONTAL);
        textLinksRow.setPadding(0, dp(6), 0, 0);
        textLinksScroll.addView(textLinksRow);
        textPanel.addView(textLinksScroll, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        root.addView(textPanel, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, listH));

        final Runnable updateCount = new Runnable() {
            @Override
            public void run() {
                int filled = 0;
                for (int i = 0; i < NOTEPAD_TOTAL_ROWS; i++) {
                    if (rows[i] != null && !rows[i].trim().isEmpty()) filled++;
                }
                countTv.setText(filled + "/100 filled • tap any link to open in new tab");
            }
        };

        final Runnable refreshTextLinks = new Runnable() {
            @Override
            public void run() {
                textLinksRow.removeAllViews();
                ArrayList<String> links = extractSafeHttpUrls(freeTextEt.getText().toString());
                for (String u : links) {
                    TextView chip = makeLinkChipView(u, dialog);
                    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                    lp.setMargins(0, 0, dp(6), 0);
                    textLinksRow.addView(chip, lp);
                }
                textLinksScroll.setVisibility(links.isEmpty() ? View.GONE : View.VISIBLE);
            }
        };

        final Runnable renderRows = new Runnable() {
            @Override
            public void run() {
                rowsList.removeAllViews();
                String q = filterEt.getText().toString().trim().toLowerCase(Locale.US);
                for (int i = 0; i < NOTEPAD_TOTAL_ROWS; i++) {
                    final int idx = i;
                    String numStr = String.valueOf(i + 1);
                    String val = rows[i] == null ? "" : rows[i];
                    if (!q.isEmpty() && !numStr.contains(q) && !val.toLowerCase(Locale.US).contains(q)) continue;
                    final boolean hasText = !val.trim().isEmpty();

                    final LinearLayout rowCard = new LinearLayout(MainActivity.this);
                    rowCard.setOrientation(LinearLayout.VERTICAL);
                    rowCard.setPadding(dp(6), dp(5), dp(6), dp(5));
                    final GradientDrawable cardBg = new GradientDrawable();
                    cardBg.setCornerRadius(dp(10));
                    rowCard.setBackground(cardBg);

                    LinearLayout topLine = new LinearLayout(MainActivity.this);
                    topLine.setOrientation(LinearLayout.HORIZONTAL);
                    topLine.setGravity(Gravity.CENTER_VERTICAL);

                    final TextView badge = new TextView(MainActivity.this);
                    badge.setText(numStr);
                    badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
                    badge.setTypeface(Typeface.DEFAULT_BOLD);
                    badge.setGravity(Gravity.CENTER);
                    badge.setTextColor(Color.WHITE);
                    final GradientDrawable badgeBg = new GradientDrawable();
                    badgeBg.setCornerRadius(dp(7));
                    badge.setBackground(badgeBg);
                    LinearLayout.LayoutParams bLp = new LinearLayout.LayoutParams(dp(32), dp(30));
                    bLp.setMargins(0, 0, dp(8), 0);
                    topLine.addView(badge, bLp);

                    final EditText input = new EditText(MainActivity.this);
                    input.setSingleLine(true);
                    input.setText(val);
                    input.setHint("Line " + numStr + "...");
                    input.setHintTextColor(Color.parseColor("#6E6989"));
                    input.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
                    input.setBackgroundColor(Color.TRANSPARENT);
                    input.setPadding(dp(2), dp(4), dp(4), dp(4));
                    topLine.addView(input, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

                    final TextView copyRowBtn = new TextView(MainActivity.this);
                    copyRowBtn.setText("⧉");
                    copyRowBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
                    copyRowBtn.setTextColor(Color.parseColor("#B5B0CE"));
                    copyRowBtn.setPadding(dp(6), dp(2), dp(6), dp(2));
                    copyRowBtn.setOnClickListener(new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            String txt = input.getText().toString().trim();
                            if (!txt.isEmpty()) {
                                ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                                if (cm != null) {
                                    cm.setPrimaryClip(ClipData.newPlainText("Row " + (idx + 1), txt));
                                    Toast.makeText(MainActivity.this, "Line " + (idx + 1) + " copied", Toast.LENGTH_SHORT).show();
                                }
                            }
                        }
                    });
                    topLine.addView(copyRowBtn);

                    final TextView clearRowBtn = new TextView(MainActivity.this);
                    clearRowBtn.setText("✕");
                    clearRowBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
                    clearRowBtn.setTextColor(Color.parseColor("#9E9AB8"));
                    clearRowBtn.setPadding(dp(6), dp(2), dp(4), dp(2));
                    topLine.addView(clearRowBtn);
                    rowCard.addView(topLine);

                    final HorizontalScrollView linksScroll = new HorizontalScrollView(MainActivity.this);
                    linksScroll.setHorizontalScrollBarEnabled(false);
                    final LinearLayout linksRow = new LinearLayout(MainActivity.this);
                    linksRow.setOrientation(LinearLayout.HORIZONTAL);
                    linksRow.setPadding(dp(40), dp(4), 0, dp(2));
                    linksScroll.addView(linksRow);
                    rowCard.addView(linksScroll);

                    final Runnable syncRowVisuals = new Runnable() {
                        @Override
                        public void run() {
                            String cur = rows[idx] == null ? "" : rows[idx];
                            boolean filled = !cur.trim().isEmpty();
                            cardBg.setColor(filled ? Color.parseColor("#1E1834") : Color.parseColor("#0D0B17"));
                            cardBg.setStroke(dp(1), filled ? accentColor : Color.parseColor("#2A263D"));
                            badgeBg.setColor(filled ? accentColor : Color.parseColor("#262338"));
                            copyRowBtn.setVisibility(filled ? View.VISIBLE : View.GONE);
                            clearRowBtn.setVisibility(filled ? View.VISIBLE : View.GONE);
                            linksRow.removeAllViews();
                            ArrayList<String> urls = extractSafeHttpUrls(cur);
                            for (String u : urls) {
                                TextView chip = makeLinkChipView(u, dialog);
                                LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(
                                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                                cLp.setMargins(0, 0, dp(6), 0);
                                linksRow.addView(chip, cLp);
                            }
                            linksScroll.setVisibility(urls.isEmpty() ? View.GONE : View.VISIBLE);
                            input.setTextColor(urls.isEmpty() ? Color.WHITE : Color.parseColor("#67E8F9"));
                        }
                    };
                    syncRowVisuals.run();

                    clearRowBtn.setOnClickListener(new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            input.setText("");
                        }
                    });
                    input.addTextChangedListener(new TextWatcher() {
                        @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
                        @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
                        @Override public void afterTextChanged(Editable s) {
                            rows[idx] = s == null ? "" : s.toString();
                            saveNotepadRows(rows);
                            updateCount.run();
                            syncRowVisuals.run();
                        }
                    });

                    LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                    rowLp.setMargins(0, 0, 0, dp(6));
                    rowsList.addView(rowCard, rowLp);
                }
            }
        };

        final Runnable applyModeUi = new Runnable() {
            @Override
            public void run() {
                GradientDrawable activeBg = new GradientDrawable();
                activeBg.setCornerRadius(dp(7));
                activeBg.setColor(accentColor);
                if (!isTextMode[0]) {
                    modeRowsBtn.setBackground(activeBg);
                    modeRowsBtn.setTextColor(Color.WHITE);
                    modeTextBtn.setBackgroundColor(Color.TRANSPARENT);
                    modeTextBtn.setTextColor(Color.parseColor("#A1A1AA"));
                    filterEt.setVisibility(View.VISIBLE);
                    rowsScroll.setVisibility(View.VISIBLE);
                    textPanel.setVisibility(View.GONE);
                    renderRows.run();
                } else {
                    modeTextBtn.setBackground(activeBg);
                    modeTextBtn.setTextColor(Color.WHITE);
                    modeRowsBtn.setBackgroundColor(Color.TRANSPARENT);
                    modeRowsBtn.setTextColor(Color.parseColor("#A1A1AA"));
                    filterEt.setVisibility(View.GONE);
                    rowsScroll.setVisibility(View.GONE);
                    textPanel.setVisibility(View.VISIBLE);
                    freeTextEt.setText(formatNotepadRowsAsText(rows));
                    refreshTextLinks.run();
                }
                updateCount.run();
            }
        };

        modeRowsBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (!isTextMode[0]) return;
                String raw = freeTextEt.getText().toString();
                String[] lines = raw.split("\n");
                for (int i = 0; i < NOTEPAD_TOTAL_ROWS; i++) {
                    rows[i] = i < lines.length ? lines[i].replaceFirst("^\\s*\\d+[.)]\\s*", "") : "";
                }
                saveNotepadRows(rows);
                prefs.edit().putString(KEY_NOTEPAD_TEXT, raw).apply();
                isTextMode[0] = false;
                applyModeUi.run();
            }
        });
        modeTextBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (isTextMode[0]) return;
                isTextMode[0] = true;
                applyModeUi.run();
            }
        });
        freeTextEt.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable s) {
                String raw = s == null ? "" : s.toString();
                prefs.edit().putString(KEY_NOTEPAD_TEXT, raw).apply();
                String[] lines = raw.split("\n");
                for (int i = 0; i < NOTEPAD_TOTAL_ROWS; i++) {
                    rows[i] = i < lines.length ? lines[i].replaceFirst("^\\s*\\d+[.)]\\s*", "") : "";
                }
                saveNotepadRows(rows);
                updateCount.run();
                refreshTextLinks.run();
            }
        });
        filterEt.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable s) {
                renderRows.run();
            }
        });

        LinearLayout footer = new LinearLayout(this);
        footer.setOrientation(LinearLayout.HORIZONTAL);
        footer.setGravity(Gravity.CENTER_VERTICAL);
        footer.setPadding(0, dp(8), 0, 0);

        Button copyAllBtn = new Button(this);
        copyAllBtn.setText("Copy All");
        copyAllBtn.setAllCaps(false);
        copyAllBtn.setTextColor(Color.WHITE);
        copyAllBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        GradientDrawable secBg = new GradientDrawable();
        secBg.setCornerRadius(dp(9));
        secBg.setColor(Color.parseColor("#262338"));
        copyAllBtn.setBackground(secBg);
        copyAllBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                String txt = isTextMode[0] ? freeTextEt.getText().toString() : formatNotepadRowsAsText(rows);
                if (TextUtils.isEmpty(txt)) {
                    Toast.makeText(MainActivity.this, "Nothing to copy", Toast.LENGTH_SHORT).show();
                    return;
                }
                ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                if (cm != null) {
                    cm.setPrimaryClip(ClipData.newPlainText("R2Y2 Notepad (1–100)", txt));
                    Toast.makeText(MainActivity.this, "All notes copied", Toast.LENGTH_SHORT).show();
                }
            }
        });

        Button clearAllBtn = new Button(this);
        clearAllBtn.setText("Clear");
        clearAllBtn.setAllCaps(false);
        clearAllBtn.setTextColor(Color.parseColor("#FB7185"));
        clearAllBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        GradientDrawable clrBg = new GradientDrawable();
        clrBg.setCornerRadius(dp(9));
        clrBg.setColor(Color.parseColor("#2A1520"));
        clearAllBtn.setBackground(clrBg);
        clearAllBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                for (int i = 0; i < NOTEPAD_TOTAL_ROWS; i++) rows[i] = "";
                saveNotepadRows(rows);
                prefs.edit().remove(KEY_NOTEPAD_TEXT).apply();
                if (isTextMode[0]) freeTextEt.setText("");
                else renderRows.run();
                updateCount.run();
                Toast.makeText(MainActivity.this, "Cleared 1–100 list", Toast.LENGTH_SHORT).show();
            }
        });

        Button doneBtn = new Button(this);
        doneBtn.setText("Done");
        doneBtn.setAllCaps(false);
        doneBtn.setTextColor(Color.WHITE);
        doneBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        GradientDrawable doneBg = new GradientDrawable();
        doneBg.setCornerRadius(dp(9));
        doneBg.setColor(accentColor);
        doneBtn.setBackground(doneBg);
        doneBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dialog.dismiss();
            }
        });

        LinearLayout.LayoutParams fLp1 = new LinearLayout.LayoutParams(0, dp(36), 1f);
        fLp1.setMargins(0, 0, dp(6), 0);
        LinearLayout.LayoutParams fLp2 = new LinearLayout.LayoutParams(0, dp(36), 1f);
        fLp2.setMargins(0, 0, dp(6), 0);
        LinearLayout.LayoutParams fLp3 = new LinearLayout.LayoutParams(0, dp(36), 1f);
        footer.addView(copyAllBtn, fLp1);
        footer.addView(clearAllBtn, fLp2);
        footer.addView(doneBtn, fLp3);
        root.addView(footer);

        applyModeUi.run();
        dialog.setView(root);
        dialog.show();
    }

    private void setFullScreen(boolean enabled) {
        fullScreenMode = enabled;
        if (tabStripScroll != null) tabStripScroll.setVisibility(enabled ? View.GONE : View.VISIBLE);
        if (browserToolbar != null) browserToolbar.setVisibility(enabled ? View.GONE : View.VISIBLE);
        if (hintFinderBar != null) hintFinderBar.setVisibility((enabled || !hintFinderOpen) ? View.GONE : View.VISIBLE);
        if (exitFullScreenChip != null) exitFullScreenChip.setVisibility(enabled ? View.VISIBLE : View.GONE);
        applySystemBarsImmersive(enabled);
    }

    @SuppressWarnings("deprecation")
    private void applySystemBarsImmersive(boolean immersive) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                if (immersive) {
                    c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                    c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                } else {
                    c.show(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                }
            }
        } else {
            int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
            if (immersive) {
                flags |= View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
            }
            getWindow().getDecorView().setSystemUiVisibility(flags);
        }
    }

    // ---- Tabs, Bookmarks & History ----

    private void showTabsDialog() {
        final String[] labels = new String[tabs.size()];
        for (int i = 0; i < tabs.size(); i++) {
            NativeTab t = tabs.get(i);
            String title = TextUtils.isEmpty(t.title) ? t.url : t.title;
            int remSec = getTabRemainingSeconds(t);
            String timerSuffix = remSec > 0 ? ("  [⏱ " + remSec + "s]") : "";
            labels[i] = (i == activeTabIndex ? "● " : "○ ") + title + timerSuffix;
        }
        AlertDialog.Builder b = new AlertDialog.Builder(this);
        b.setTitle("Open Tabs (" + tabs.size() + ")");
        b.setItems(labels, new DialogInterface.OnClickListener() {
            @Override
            public void onClick(DialogInterface dialog, int which) {
                switchToTab(which);
            }
        });
        b.setPositiveButton("+ New Tab", new DialogInterface.OnClickListener() {
            @Override
            public void onClick(DialogInterface dialog, int which) {
                openUrlInBrowser("https://www.google.com/", true);
            }
        });
        b.setNeutralButton("Close Current", new DialogInterface.OnClickListener() {
            @Override
            public void onClick(DialogInterface dialog, int which) {
                closeTab(activeTabIndex);
            }
        });
        b.setNegativeButton("Done", null);
        b.show();
    }

    private JSONArray loadJsonArray(String key) {
        try {
            return new JSONArray(prefs.getString(key, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private boolean isBookmarked(String url) {
        if (TextUtils.isEmpty(url)) return false;
        JSONArray arr = loadJsonArray(KEY_BOOKMARKS);
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o != null && url.equals(o.optString("url"))) return true;
        }
        return false;
    }

    private void toggleBookmark(String url, String title) {
        if (TextUtils.isEmpty(url)) return;
        JSONArray arr = loadJsonArray(KEY_BOOKMARKS);
        JSONArray next = new JSONArray();
        boolean removed = false;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o != null && url.equals(o.optString("url"))) {
                removed = true;
            } else if (o != null) {
                next.put(o);
            }
        }
        if (!removed) {
            try {
                JSONObject item = new JSONObject();
                item.put("url", url);
                item.put("title", TextUtils.isEmpty(title) ? url : title);
                next.put(item);
            } catch (Exception ignored) {}
        }
        prefs.edit().putString(KEY_BOOKMARKS, next.toString()).apply();
        Toast.makeText(this, removed ? "Bookmark removed" : "Bookmark saved", Toast.LENGTH_SHORT).show();
    }

    private void showBookmarksDialog() {
        final JSONArray arr = loadJsonArray(KEY_BOOKMARKS);
        if (arr.length() == 0) {
            Toast.makeText(this, "No bookmarks saved yet", Toast.LENGTH_SHORT).show();
            return;
        }
        String[] labels = new String[arr.length()];
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            labels[i] = o != null ? o.optString("title", o.optString("url")) : "";
        }
        new AlertDialog.Builder(this)
                .setTitle("Bookmarks")
                .setItems(labels, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        JSONObject o = arr.optJSONObject(which);
                        if (o != null) openUrlInBrowser(o.optString("url"), true);
                    }
                })
                .setNegativeButton("Close", null)
                .show();
    }

    private void recordHistory(String url, String title) {
        if (TextUtils.isEmpty(url) || url.startsWith("about:")) return;
        JSONArray existing = loadJsonArray(KEY_HISTORY);
        JSONArray next = new JSONArray();
        try {
            JSONObject head = new JSONObject();
            head.put("url", url);
            head.put("title", TextUtils.isEmpty(title) ? url : title);
            next.put(head);
            for (int i = 0; i < Math.min(existing.length(), 40); i++) {
                JSONObject o = existing.optJSONObject(i);
                if (o != null && !url.equals(o.optString("url"))) {
                    next.put(o);
                }
            }
            prefs.edit().putString(KEY_HISTORY, next.toString()).apply();
        } catch (Exception ignored) {}
    }

    private void showHistoryDialog() {
        final JSONArray arr = loadJsonArray(KEY_HISTORY);
        if (arr.length() == 0) {
            Toast.makeText(this, "No history yet", Toast.LENGTH_SHORT).show();
            return;
        }
        String[] labels = new String[arr.length()];
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            labels[i] = o != null ? o.optString("title", o.optString("url")) : "";
        }
        new AlertDialog.Builder(this)
                .setTitle("History")
                .setItems(labels, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        JSONObject o = arr.optJSONObject(which);
                        if (o != null) openUrlInBrowser(o.optString("url"), true);
                    }
                })
                .setNeutralButton("Clear History", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        prefs.edit().putString(KEY_HISTORY, "[]").apply();
                        Toast.makeText(MainActivity.this, "History cleared", Toast.LENGTH_SHORT).show();
                    }
                })
                .setNegativeButton("Close", null)
                .show();
    }

    // ---- File Upload & Downloads ----

    private boolean launchFileChooser(ValueCallback<Uri[]> callback, WebChromeClient.FileChooserParams params) {
        if (filePathCallback != null) {
            filePathCallback.onReceiveValue(null);
        }
        filePathCallback = callback;
        try {
            Intent intent = params != null ? params.createIntent() : new Intent(Intent.ACTION_GET_CONTENT);
            startActivityForResult(intent, FILE_CHOOSER_REQ);
            return true;
        } catch (Exception e) {
            filePathCallback = null;
            return false;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQ && filePathCallback != null) {
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int cnt = data.getClipData().getItemCount();
                    result = new Uri[cnt];
                    for (int i = 0; i < cnt; i++) {
                        result[i] = data.getClipData().getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    result = new Uri[]{data.getData()};
                }
            }
            filePathCallback.onReceiveValue(result);
            filePathCallback = null;
        }
    }

    private void enqueueDownload(String url, String userAgent, String contentDisposition, String mimeType) {
        try {
            DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
            String fileName = URLUtil.guessFileName(url, contentDisposition, mimeType);
            req.setTitle(fileName);
            req.setDescription("Downloading with R2Y2 Browser");
            String cookies = CookieManager.getInstance().getCookie(url);
            if (!TextUtils.isEmpty(cookies)) req.addRequestHeader("cookie", cookies);
            if (!TextUtils.isEmpty(userAgent)) req.addRequestHeader("User-Agent", userAgent);
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm != null) {
                dm.enqueue(req);
                Toast.makeText(this, "Downloading: " + fileName, Toast.LENGTH_SHORT).show();
            }
        } catch (Exception e) {
            Toast.makeText(this, "Download failed", Toast.LENGTH_SHORT).show();
        }
    }

    private void hideKeyboard(View v) {
        InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        if (imm != null && v != null) {
            imm.hideSoftInputFromWindow(v.getWindowToken(), 0);
        }
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()));
    }

    private void handleBackNavigation(boolean fromInvokedCallback) {
        if (customVideoView != null) {
            WebView wv = getActiveWebView();
            if (wv != null) {
                wv.evaluateJavascript("document.exitFullscreen&&document.exitFullscreen();", null);
            }
            return;
        }
        if (browserOverlay != null && browserOverlay.getVisibility() == View.VISIBLE) {
            if (activeMenuPopup != null && activeMenuPopup.isShowing()) {
                dismissActiveMenu();
                return;
            }
            hideErrorBanner();
            NativeTab active = getActiveTab();
            if (active != null && active.webView != null) {
                // 1. Always use native WebView back stack first (preserves exact DOM + scroll position)
                if (active.webView.canGoBack()) {
                    if (active.urlHistoryIndex > 0) {
                        active.urlHistoryIndex--;
                    }
                    active.navigatingInternalHistory = true;
                    active.webView.goBack();
                    return;
                }
                // 2. Fallback: internal per-tab URL history stack (never loads google.com)
                if (active.urlHistoryIndex > 0 && active.urlHistoryIndex - 1 < active.urlHistory.size()) {
                    active.urlHistoryIndex--;
                    String prevUrl = active.urlHistory.get(active.urlHistoryIndex);
                    if (!TextUtils.isEmpty(prevUrl)) {
                        active.navigatingInternalHistory = true;
                        active.url = prevUrl;
                        addressBar.setText(prevUrl);
                        loadUrlForTab(active, prevUrl);
                        return;
                    }
                }
                // 3. Child tab (e.g. YouTube opened from cubig.club/account) -> close it & return to parent tab!
                if (!TextUtils.isEmpty(active.openerTabId) && findTabIndexById(active.openerTabId) >= 0) {
                    closeTab(activeTabIndex);
                    return;
                }
                // 4. Other tabs still open -> switch back to most recently used tab instead of leaving browser
                if (tabs.size() > 1) {
                    closeTab(activeTabIndex);
                    return;
                }
            }
            // 5. Last remaining tab with zero history -> return cleanly to workspace UI (never load google.com)
            closeBrowserOverlay();
            return;
        }
        if (appWebView != null && appWebView.canGoBack()) {
            appWebView.goBack();
            return;
        }
        if (fromInvokedCallback) {
            finish();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        handleBackNavigation(false);
    }

    @Override
    protected void onResume() {
        super.onResume();
        CookieManager.getInstance().flush();
        if (isGoogleAuthPending) {
            syncAndReturnToPageOne();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    private void buildAutoClickerOverlay(final FrameLayout container) {
        // 1. Draggable Target Crosshair
        autoClickerCrosshair = new FrameLayout(this);
        GradientDrawable ring = new GradientDrawable();
        ring.setShape(GradientDrawable.OVAL);
        ring.setColor(Color.parseColor("#2A9333EA"));
        ring.setStroke(dp(2), Color.parseColor("#C084FC"));
        autoClickerCrosshair.setBackground(ring);
        autoClickerCrosshair.setVisibility(View.GONE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            autoClickerCrosshair.setElevation(dp(12));
        }

        View centerDot = new View(this);
        GradientDrawable dot = new GradientDrawable();
        dot.setShape(GradientDrawable.OVAL);
        dot.setColor(Color.parseColor("#F43F5E"));
        centerDot.setBackground(dot);
        autoClickerCrosshair.addView(centerDot, new FrameLayout.LayoutParams(dp(8), dp(8), Gravity.CENTER));

        final float[] dragOffset = new float[2];
        autoClickerCrosshair.setOnTouchListener(new View.OnTouchListener() {
            @Override
            public boolean onTouch(View v, MotionEvent event) {
                int w = container.getWidth();
                int h = container.getHeight();
                if (w <= 0 || h <= 0) return false;
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        dragOffset[0] = v.getX() - event.getRawX();
                        dragOffset[1] = v.getY() - event.getRawY();
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        float nx = Math.max(0f, Math.min(w - v.getWidth(), event.getRawX() + dragOffset[0]));
                        float ny = Math.max(0f, Math.min(h - v.getHeight(), event.getRawY() + dragOffset[1]));
                        v.setX(nx);
                        v.setY(ny);
                        autoClickerTargetXPct = (nx + v.getWidth() * 0.5f) / w;
                        autoClickerTargetYPct = (ny + v.getHeight() * 0.5f) / h;
                        return true;
                }
                return true;
            }
        });
        FrameLayout.LayoutParams chLp = new FrameLayout.LayoutParams(dp(44), dp(44));
        chLp.gravity = Gravity.TOP | Gravity.START;
        container.addView(autoClickerCrosshair, chLp);

        // 2. Compact floating dark control bar
        autoClickerBar = new LinearLayout(this);
        autoClickerBar.setOrientation(LinearLayout.HORIZONTAL);
        autoClickerBar.setGravity(Gravity.CENTER_VERTICAL);
        autoClickerBar.setPadding(dp(10), dp(7), dp(10), dp(7));
        GradientDrawable barBg = new GradientDrawable();
        barBg.setCornerRadius(dp(14));
        barBg.setColor(Color.parseColor("#EE23222B"));
        barBg.setStroke(dp(1), Color.parseColor("#524D68"));
        autoClickerBar.setBackground(barBg);
        autoClickerBar.setVisibility(View.GONE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            autoClickerBar.setElevation(dp(14));
        }

        autoClickerStartBtn = makeHintSmallBtn("Start", "#9333EA", "#FFFFFF");
        autoClickerStartBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (autoClickerRunning) {
                    stopNativeAutoClicker();
                } else {
                    startNativeAutoClicker(autoClickerTargetXPct, autoClickerTargetYPct,
                            autoClickerIntervalMs, autoClickerMaxClicks);
                }
            }
        });

        TextView minusInt = makeHintSmallBtn("−", "#323040", "#FFFFFF");
        minusInt.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                autoClickerIntervalMs = Math.max(100, autoClickerIntervalMs - 100);
                refreshAutoClickerUi();
            }
        });

        autoClickerIntervalTv = new TextView(this);
        autoClickerIntervalTv.setText(autoClickerIntervalMs + "ms");
        autoClickerIntervalTv.setTextColor(Color.WHITE);
        autoClickerIntervalTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        autoClickerIntervalTv.setTypeface(Typeface.DEFAULT_BOLD);
        autoClickerIntervalTv.setPadding(dp(6), 0, dp(6), 0);

        TextView plusInt = makeHintSmallBtn("+", "#323040", "#FFFFFF");
        plusInt.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                autoClickerIntervalMs = Math.min(10000, autoClickerIntervalMs + 100);
                refreshAutoClickerUi();
            }
        });

        autoClickerCountTv = new TextView(this);
        autoClickerCountTv.setText("#0");
        autoClickerCountTv.setTextColor(Color.parseColor("#C084FC"));
        autoClickerCountTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        autoClickerCountTv.setTypeface(Typeface.DEFAULT_BOLD);
        autoClickerCountTv.setPadding(dp(8), 0, dp(6), 0);

        TextView resetBtn = makeHintSmallBtn("↺", "#323040", "#E4E4E7");
        resetBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                autoClickerClickCount = 0;
                refreshAutoClickerUi();
            }
        });

        TextView closeBtn = makeHintSmallBtn("×", "#3F2632", "#FB7185");
        closeBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                hideAutoClickerOverlay();
            }
        });

        LinearLayout.LayoutParams gap = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        gap.setMargins(dp(4), 0, 0, 0);

        autoClickerBar.addView(autoClickerStartBtn);
        autoClickerBar.addView(minusInt, gap);
        autoClickerBar.addView(autoClickerIntervalTv);
        autoClickerBar.addView(plusInt);
        autoClickerBar.addView(autoClickerCountTv);
        autoClickerBar.addView(resetBtn);
        autoClickerBar.addView(closeBtn, gap);

        final float[] barDragY = new float[1];
        autoClickerBar.setOnTouchListener(new View.OnTouchListener() {
            @Override
            public boolean onTouch(View v, MotionEvent event) {
                int h = container.getHeight();
                if (h <= 0) return false;
                if (event.getActionMasked() == MotionEvent.ACTION_DOWN) {
                    barDragY[0] = v.getY() - event.getRawY();
                    return true;
                } else if (event.getActionMasked() == MotionEvent.ACTION_MOVE) {
                    float ny = Math.max(dp(6), Math.min(h - v.getHeight() - dp(6), event.getRawY() + barDragY[0]));
                    v.setY(ny);
                    return true;
                }
                return false;
            }
        });

        FrameLayout.LayoutParams barLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        barLp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        barLp.bottomMargin = dp(16);
        container.addView(autoClickerBar, barLp);
    }

    private void positionAutoClickerCrosshair() {
        if (autoClickerCrosshair == null || browserTabWrapper == null) return;
        browserTabWrapper.post(new Runnable() {
            @Override
            public void run() {
                int w = browserTabWrapper.getWidth();
                int h = browserTabWrapper.getHeight();
                if (w > 0 && h > 0) {
                    int cw = autoClickerCrosshair.getWidth() > 0 ? autoClickerCrosshair.getWidth() : dp(44);
                    int ch = autoClickerCrosshair.getHeight() > 0 ? autoClickerCrosshair.getHeight() : dp(44);
                    float x = Math.max(0f, Math.min(w - cw, autoClickerTargetXPct * w - cw * 0.5f));
                    float y = Math.max(0f, Math.min(h - ch, autoClickerTargetYPct * h - ch * 0.5f));
                    autoClickerCrosshair.setX(x);
                    autoClickerCrosshair.setY(y);
                }
            }
        });
    }

    private void refreshAutoClickerUi() {
        if (autoClickerIntervalTv != null) {
            autoClickerIntervalTv.setText(autoClickerIntervalMs + "ms");
        }
        if (autoClickerCountTv != null) {
            autoClickerCountTv.setText("#" + autoClickerClickCount);
        }
        if (autoClickerStartBtn != null) {
            autoClickerStartBtn.setText(autoClickerRunning ? "Stop" : "Start");
            GradientDrawable sBg = new GradientDrawable();
            sBg.setCornerRadius(dp(7));
            sBg.setColor(Color.parseColor(autoClickerRunning ? "#E11D48" : "#9333EA"));
            autoClickerStartBtn.setBackground(sBg);
        }
        updateMenuButtonHighlight();
    }

    private void showAutoClickerOverlay() {
        autoClickerPanelVisible = true;
        if (autoClickerCrosshair != null) {
            autoClickerCrosshair.setVisibility(View.VISIBLE);
            positionAutoClickerCrosshair();
        }
        if (autoClickerBar != null) {
            autoClickerBar.setVisibility(View.VISIBLE);
        }
        refreshAutoClickerUi();
    }

    private void hideAutoClickerOverlay() {
        stopNativeAutoClicker();
        autoClickerPanelVisible = false;
        if (autoClickerCrosshair != null) autoClickerCrosshair.setVisibility(View.GONE);
        if (autoClickerBar != null) autoClickerBar.setVisibility(View.GONE);
        updateMenuButtonHighlight();
    }

    private void dispatchAutoClickTap() {
        if (!autoClickerRunning || browserOverlay == null || browserOverlay.getVisibility() != View.VISIBLE) {
            return;
        }
        final WebView wv = getActiveWebView();
        if (wv == null || wv.getWidth() <= 0 || wv.getHeight() <= 0) return;

        float x = Math.max(1f, Math.min(wv.getWidth() - 1f, autoClickerTargetXPct * wv.getWidth()));
        float y = Math.max(1f, Math.min(wv.getHeight() - 1f, autoClickerTargetYPct * wv.getHeight()));

        long downTime = SystemClock.uptimeMillis();
        MotionEvent down = MotionEvent.obtain(downTime, downTime, MotionEvent.ACTION_DOWN, x, y, 0);
        MotionEvent up = MotionEvent.obtain(downTime, downTime + 35, MotionEvent.ACTION_UP, x, y, 0);
        wv.dispatchTouchEvent(down);
        wv.dispatchTouchEvent(up);
        down.recycle();
        up.recycle();

        autoClickerClickCount++;
        refreshAutoClickerUi();

        if (autoClickerCrosshair != null && autoClickerCrosshair.getVisibility() == View.VISIBLE) {
            autoClickerCrosshair.setScaleX(0.84f);
            autoClickerCrosshair.setScaleY(0.84f);
            autoClickerCrosshair.animate().scaleX(1f).scaleY(1f).setDuration(120).start();
        }
    }

    private void startNativeAutoClicker(float xPct, float yPct, int intervalMs, int maxClicks) {
        stopNativeAutoClicker();
        autoClickerTargetXPct = Math.max(0.02f, Math.min(0.98f, xPct));
        autoClickerTargetYPct = Math.max(0.02f, Math.min(0.98f, yPct));
        autoClickerIntervalMs = Math.max(100, Math.min(10000, intervalMs));
        autoClickerMaxClicks = Math.max(0, maxClicks);
        autoClickerRunning = true;
        autoClickerPanelVisible = true;
        if (autoClickerCrosshair != null) {
            autoClickerCrosshair.setVisibility(View.VISIBLE);
            positionAutoClickerCrosshair();
        }
        if (autoClickerBar != null) {
            autoClickerBar.setVisibility(View.VISIBLE);
        }
        refreshAutoClickerUi();

        autoClickerRunnable = new Runnable() {
            @Override
            public void run() {
                if (!autoClickerRunning) return;
                dispatchAutoClickTap();
                if (autoClickerMaxClicks > 0 && autoClickerClickCount >= autoClickerMaxClicks) {
                    stopNativeAutoClicker();
                    return;
                }
                mainHandler.postDelayed(this, autoClickerIntervalMs);
            }
        };
        mainHandler.postDelayed(autoClickerRunnable, autoClickerIntervalMs);
    }

    private void stopNativeAutoClicker() {
        autoClickerRunning = false;
        if (autoClickerRunnable != null) {
            mainHandler.removeCallbacks(autoClickerRunnable);
            autoClickerRunnable = null;
        }
        refreshAutoClickerUi();
    }

    @Override
    protected void onDestroy() {
        dismissActiveMenu();
        stopNativeAutoClicker();
        stopTabTimerTicker();
        for (int i = 0; i < tabs.size(); i++) {
            tabs.get(i).webView.destroy();
        }
        tabs.clear();
        if (appWebView != null) appWebView.destroy();
        super.onDestroy();
    }

    public class R2Y2AndroidBridge {
        @JavascriptInterface
        public boolean isNativeApp() {
            return true;
        }

        @JavascriptInterface
        public String getAppVersion() {
            return APP_VERSION;
        }

        @JavascriptInterface
        public void openUrl(final String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    openUrlInBrowser(url, false);
                }
            });
        }

        @JavascriptInterface
        public void openUrlInNewTab(final String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    openUrlInBrowser(url, true);
                }
            });
        }

        @JavascriptInterface
        public void openUrlInNewTabWithTimer(final String url, final int durationSec) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    String opener = (activeTabIndex >= 0 && activeTabIndex < tabs.size())
                            ? tabs.get(activeTabIndex).id : null;
                    openUrlInBrowser(url, true, true, opener, Math.max(0, durationSec));
                }
            });
        }

        @JavascriptInterface
        public void openUrlInBackgroundTab(final String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    openBackgroundTabSilently(url);
                }
            });
        }

        @JavascriptInterface
        public void openOrFocusUrl(final String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    openOrFocusUrlInBrowser(url);
                }
            });
        }

        @JavascriptInterface
        public String getActiveTabUrl() {
            NativeTab active = getActiveTab();
            if (active == null) return "";
            return (active.webView != null && !TextUtils.isEmpty(active.webView.getUrl()))
                    ? active.webView.getUrl() : (active.url == null ? "" : active.url);
        }

        @JavascriptInterface
        public void openInCustomTab(final String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    openInCustomTabInternal(url);
                }
            });
        }

        @JavascriptInterface
        public void setDesktopSite(final boolean enabled) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.toggleActiveTabDesktopSite(enabled, false);
                }
            });
        }

        @JavascriptInterface
        public void setPullToRefresh(final boolean enabled) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.setPullToRefreshEnabled(enabled, false);
                }
            });
        }

        @JavascriptInterface
        public void setNavPosition(final boolean bottom) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.applyNavPosition(bottom, false);
                }
            });
        }

        @JavascriptInterface
        public void setPageZoom(final int zoomPercent) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.setPageZoom(zoomPercent, false);
                }
            });
        }

        @JavascriptInterface
        public void setFullScreen(final boolean enabled) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.setFullScreen(enabled);
                }
            });
        }

        @JavascriptInterface
        public void openBookmarks() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    showBookmarksDialog();
                }
            });
        }

        @JavascriptInterface
        public void openHistory() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    showHistoryDialog();
                }
            });
        }

        @JavascriptInterface
        public void openTabs() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    showTabsDialog();
                }
            });
        }

        @JavascriptInterface
        public void startAutoClicker(final double xPct, final double yPct, final int intervalMs, final int maxClicks) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    startNativeAutoClicker((float) xPct, (float) yPct, intervalMs, maxClicks);
                }
            });
        }

        @JavascriptInterface
        public void stopAutoClicker() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    stopNativeAutoClicker();
                }
            });
        }

        @JavascriptInterface
        public void tapAtPoint(final double xPct, final double yPct) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (browserOverlay == null || browserOverlay.getVisibility() != View.VISIBLE) {
                        return;
                    }
                    WebView wv = getActiveWebView();
                    if (wv == null || wv.getWidth() <= 0 || wv.getHeight() <= 0) return;
                    float x = Math.max(1f, Math.min(wv.getWidth() - 1f, (float) xPct * wv.getWidth()));
                    float y = Math.max(1f, Math.min(wv.getHeight() - 1f, (float) yPct * wv.getHeight()));
                    long downTime = SystemClock.uptimeMillis();
                    MotionEvent down = MotionEvent.obtain(downTime, downTime, MotionEvent.ACTION_DOWN, x, y, 0);
                    MotionEvent up = MotionEvent.obtain(downTime, downTime + 35, MotionEvent.ACTION_UP, x, y, 0);
                    wv.dispatchTouchEvent(down);
                    wv.dispatchTouchEvent(up);
                    down.recycle();
                    up.recycle();
                }
            });
        }

        @JavascriptInterface
        public void openGoogleSignIn(final String authUrl) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    openGoogleSignInInSameFlow(TextUtils.isEmpty(authUrl) ? PAGE_ONE_URL : authUrl);
                }
            });
        }

        @JavascriptInterface
        public void returnToPageOne() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    isGoogleAuthPending = false;
                    syncAndForceLoadPageOne(true);
                }
            });
        }
    }
}
