package com.r2y2.fastportal

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.Message
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.SslErrorHandler
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabsIntent
import androidx.webkit.WebViewAssetLoader
import java.net.URLEncoder
import java.util.Locale

class MainActivity : AppCompatActivity() {

    companion object {
        private const val ASSET_HOST = "appassets.androidplatform.net"
        private const val BUNDLED_START_URL = "https://$ASSET_HOST/assets/www/index.html"
        private const val PAGE_ONE_URL = "https://r2y2.com/sites"
        private const val DESKTOP_UA =
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        private const val TIMER_DURATION_SEC = 40
    }

    private data class BrowserTab(
        val id: String,
        var webView: WebView,
        var url: String,
        var title: String = "Start page",
        var desktopSite: Boolean = false,
        var timerStartMs: Long = 0L,
        var timerDurationSec: Int = 0,
        var timerCompleted: Boolean = false
    )

    private lateinit var urlInput: EditText
    private lateinit var btnTabs: TextView
    private lateinit var tabStrip: LinearLayout
    private lateinit var progressBar: ProgressBar
    private lateinit var tabContainer: FrameLayout
    private lateinit var authFallbackBanner: LinearLayout
    private lateinit var assetLoader: WebViewAssetLoader

    private val tabs = mutableListOf<BrowserTab>()
    private var activeTabIndex = -1
    private var tabSeq = 1
    private var isGoogleAuthPending = false
    private var keepAuthFallbackVisible = false
    private var lastGoogleAuthUrl = PAGE_ONE_URL
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    private val timerTicker = object : Runnable {
        override fun run() {
            renderTabStrip()
            if (tabs.any { remainingSeconds(it) > 0 }) {
                mainHandler.postDelayed(this, 1000L)
            }
        }
    }

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = filePathCallback ?: return@registerForActivityResult
            val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
            callback.onReceiveValue(uris)
            filePathCallback = null
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        assetLoader = WebViewAssetLoader.Builder()
            .setDomain(ASSET_HOST)
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        CookieManager.getInstance().setAcceptCookie(true)

        urlInput = findViewById(R.id.urlInput)
        btnTabs = findViewById(R.id.btnTabs)
        tabStrip = findViewById(R.id.tabStrip)
        progressBar = findViewById(R.id.progressBar)
        tabContainer = findViewById(R.id.tabContainer)
        authFallbackBanner = findViewById(R.id.authFallbackBanner)

        findViewById<ImageButton>(R.id.btnBack).setOnClickListener { handleBackAction() }
        findViewById<ImageButton>(R.id.btnForward).setOnClickListener {
            val wv = activeTab()?.webView
            if (wv != null && wv.canGoForward()) wv.goForward()
        }
        findViewById<ImageButton>(R.id.btnReload).setOnClickListener {
            CookieManager.getInstance().flush()
            activeTab()?.webView?.reload()
        }
        findViewById<Button>(R.id.btnGo).setOnClickListener { navigateFromOmnibox() }
        btnTabs.setOnClickListener { showTabsDialog() }
        findViewById<ImageButton>(R.id.btnMenu).setOnClickListener { anchor -> showMainMenu(anchor) }

        findViewById<Button>(R.id.btnRetryGoogleSignIn).setOnClickListener {
            openGoogleSignInInCustomTab(lastGoogleAuthUrl)
        }
        findViewById<Button>(R.id.btnRefreshPage).setOnClickListener {
            CookieManager.getInstance().flush()
            activeTab()?.webView?.reload() ?: openUrlInTab(PAGE_ONE_URL, newTab = false, switchTo = true)
        }
        findViewById<TextView>(R.id.btnDismissFallback).setOnClickListener {
            keepAuthFallbackVisible = false
            authFallbackBanner.visibility = View.GONE
        }

        urlInput.setOnEditorActionListener { _, actionId, event ->
            if (actionId == EditorInfo.IME_ACTION_GO ||
                actionId == EditorInfo.IME_ACTION_DONE ||
                (event != null && event.keyCode == KeyEvent.KEYCODE_ENTER && event.action == KeyEvent.ACTION_DOWN)
            ) {
                navigateFromOmnibox()
                true
            } else {
                false
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                handleBackAction()
            }
        })

        openUrlInTab(BUNDLED_START_URL, newTab = true, switchTo = true, title = "R2Y2 Home")
        handleAuthCallbackIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleAuthCallbackIntent(intent)
    }

    override fun onResume() {
        super.onResume()
        CookieManager.getInstance().flush()
        if (isGoogleAuthPending) {
            isGoogleAuthPending = false
            syncAndLoadPageOne()
        }
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onDestroy() {
        mainHandler.removeCallbacks(timerTicker)
        tabs.forEach { it.webView.destroy() }
        tabs.clear()
        super.onDestroy()
    }

    private fun activeTab(): BrowserTab? =
        if (activeTabIndex in tabs.indices) tabs[activeTabIndex] else null

    private fun handleBackAction() {
        val wv = activeTab()?.webView
        if (wv != null && wv.canGoBack()) {
            wv.goBack()
        } else if (tabs.size > 1) {
            closeTab(activeTabIndex)
        } else {
            finish()
        }
    }

    private fun handleAuthCallbackIntent(intent: Intent?) {
        val data = intent?.data ?: return
        val scheme = data.scheme?.lowercase(Locale.US) ?: return
        val host = data.host?.lowercase(Locale.US) ?: return
        val path = data.path ?: ""
        if (scheme == "r2y2" && host == "auth" && path.startsWith("/callback")) {
            isGoogleAuthPending = false
            syncAndLoadPageOne()
            Toast.makeText(this, "Returned to R2Y2 Sites (Page 1)", Toast.LENGTH_SHORT).show()
        }
    }

    private fun syncAndLoadPageOne() {
        val cm = CookieManager.getInstance()
        cm.setAcceptCookie(true)
        activeTab()?.webView?.let { cm.setAcceptThirdPartyCookies(it, true) }
        cm.flush()

        keepAuthFallbackVisible = true
        authFallbackBanner.visibility = View.VISIBLE
        mainHandler.postDelayed({
            openUrlInTab(PAGE_ONE_URL, newTab = false, switchTo = true, title = "R2Y2 Sites")
            CookieManager.getInstance().flush()
            authFallbackBanner.visibility = View.VISIBLE
            activeTab()?.webView?.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('r2y2:auth-callback'));",
                null
            )
        }, 200L)
    }

    private fun navigateFromOmnibox() {
        val raw = urlInput.text.toString().trim()
        if (raw.isEmpty()) return
        val target = normalizeUrl(raw)
        val uri = Uri.parse(target)
        if (isAuthOrOAuthUrl(uri)) {
            openGoogleSignInInCustomTab(target)
        } else {
            openUrlInTab(target, newTab = false, switchTo = true)
        }
    }

    private fun normalizeUrl(raw: String): String {
        if (raw.startsWith("http://") || raw.startsWith("https://")) return raw
        if (raw.contains(".") && !raw.contains(" ")) return "https://$raw"
        return "https://www.google.com/search?q=${URLEncoder.encode(raw, "UTF-8")}"
    }

    @SuppressLint("SetJavaScriptEnabled", "AddJavascriptInterface")
    private fun createConfiguredWebView(tabRef: () -> BrowserTab?): WebView {
        val wv = WebView(this)
        wv.setBackgroundColor(Color.WHITE)

        wv.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            javaScriptCanOpenWindowsAutomatically = true
            setSupportMultipleWindows(true)
            useWideViewPort = true
            loadWithOverviewMode = false
            allowFileAccess = false
            allowContentAccess = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            setSupportZoom(true)
            builtInZoomControls = true
            displayZoomControls = false
        }

        val cm = CookieManager.getInstance()
        cm.setAcceptCookie(true)
        cm.setAcceptThirdPartyCookies(wv, true)

        wv.addJavascriptInterface(PortalBridge(), "R2Y2Android")

        wv.setOnLongClickListener {
            val hit = wv.hitTestResult
            val link = hit.extra
            if ((hit.type == WebView.HitTestResult.SRC_ANCHOR_TYPE ||
                    hit.type == WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE) &&
                !link.isNullOrBlank()
            ) {
                showLinkContextMenu(link)
                true
            } else {
                false
            }
        }

        wv.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (view !== activeTab()?.webView) return
                progressBar.visibility = if (newProgress >= 100) View.GONE else View.VISIBLE
                progressBar.progress = newProgress
            }

            override fun onReceivedTitle(view: WebView?, title: String?) {
                if (!title.isNullOrBlank()) {
                    tabRef()?.title = title
                    renderTabStrip()
                }
            }

            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val transportObj = resultMsg?.obj as? WebView.WebViewTransport ?: return false
                val handled = booleanArrayOf(false)
                val temp = WebView(this@MainActivity).apply {
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.databaseEnabled = true
                    settings.javaScriptCanOpenWindowsAutomatically = true
                    CookieManager.getInstance().setAcceptCookie(true)
                    CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)
                }
                val cleanup = Runnable {
                    try {
                        temp.stopLoading()
                        temp.destroy()
                    } catch (_: Exception) {
                    }
                }
                temp.webChromeClient = object : WebChromeClient() {
                    override fun onCloseWindow(window: WebView?) {
                        mainHandler.post(cleanup)
                    }
                }
                temp.webViewClient = object : WebViewClient() {
                    private fun dispatch(popupUrl: String?): Boolean {
                        if (handled[0]) return true
                        if (popupUrl.isNullOrBlank() || popupUrl.equals("about:blank", true)) return false
                        handled[0] = true
                        val uri = Uri.parse(popupUrl)
                        if (isAuthOrOAuthUrl(uri)) {
                            openGoogleSignInInCustomTab(popupUrl)
                        } else {
                            openUrlInTab(popupUrl, newTab = true, switchTo = true)
                        }
                        mainHandler.post(cleanup)
                        return true
                    }

                    override fun shouldOverrideUrlLoading(v: WebView?, request: WebResourceRequest?): Boolean =
                        dispatch(request?.url?.toString())

                    override fun onPageStarted(v: WebView?, url: String?, favicon: Bitmap?) {
                        dispatch(url)
                    }
                }
                transportObj.webView = temp
                resultMsg.sendToTarget()
                mainHandler.postDelayed(cleanup, 8000L)
                return true
            }

            override fun onShowFileChooser(
                webView: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                params: FileChooserParams?
            ): Boolean {
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback
                return try {
                    val intent = params?.createIntent() ?: return false
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    filePathCallback = null
                    false
                }
            }
        }

        wv.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val uri = request?.url ?: return null
                return if (ASSET_HOST.equals(uri.host, ignoreCase = true)) {
                    assetLoader.shouldInterceptRequest(uri)
                } else {
                    null
                }
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                return handleNavigation(uri)
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                if (!url.isNullOrBlank()) {
                    tabRef()?.url = url
                    if (view === activeTab()?.webView && !urlInput.hasFocus()) {
                        urlInput.setText(if (url.startsWith("https://$ASSET_HOST")) "" else url)
                    }
                    if (!keepAuthFallbackVisible) {
                        authFallbackBanner.visibility = View.GONE
                    }
                }
                renderTabStrip()
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                CookieManager.getInstance().flush()
                if (view === activeTab()?.webView) {
                    progressBar.visibility = View.GONE
                }
                renderTabStrip()
            }

            override fun onReceivedSslError(
                view: WebView?,
                handler: SslErrorHandler?,
                error: android.net.http.SslError?
            ) {
                handler?.cancel()
            }
        }

        return wv
    }

    private fun handleNavigation(uri: Uri): Boolean {
        val scheme = uri.scheme?.lowercase(Locale.US) ?: ""
        val host = uri.host?.lowercase(Locale.US) ?: ""

        if (ASSET_HOST.equals(host, ignoreCase = true)) return false

        if (scheme == "http" || scheme == "https") {
            if (isUnwantedDashboardRedirect(uri)) {
                syncAndLoadPageOne()
                return true
            }
            if (isAuthOrOAuthUrl(uri)) {
                openGoogleSignInInCustomTab(uri.toString())
                return true
            }
            return false
        }

        // Prevent intent:// or googlechrome:// handoffs from escaping to standalone Chrome
        if (scheme == "intent") {
            return try {
                val parsed = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME)
                val target = parsed.getStringExtra("browser_fallback_url") ?: parsed.dataString
                if (!target.isNullOrBlank() && (target.startsWith("http://") || target.startsWith("https://"))) {
                    val targetUri = Uri.parse(target)
                    if (isAuthOrOAuthUrl(targetUri)) {
                        openGoogleSignInInCustomTab(target)
                    } else {
                        openUrlInTab(target, newTab = false, switchTo = true)
                    }
                }
                true
            } catch (_: Exception) {
                true
            }
        }

        if (scheme == "googlechrome" || scheme == "googlechromes") {
            val inner = uri.getQueryParameter("url")
            if (!inner.isNullOrBlank()) {
                val innerUri = Uri.parse(inner)
                if (isAuthOrOAuthUrl(innerUri)) {
                    openGoogleSignInInCustomTab(inner)
                } else {
                    openUrlInTab(inner, newTab = false, switchTo = true)
                }
            }
            return true
        }

        if (scheme == "r2y2") {
            handleAuthCallbackIntent(Intent(Intent.ACTION_VIEW, uri))
            return true
        }

        return true
    }

    private fun isUnwantedDashboardRedirect(uri: Uri): Boolean {
        val host = uri.host?.lowercase(Locale.US) ?: return false
        val path = uri.path?.lowercase(Locale.US) ?: return false
        if (host != "r2y2.com" && host != "www.r2y2.com") return false
        return path == "/dashboard" || path.startsWith("/dashboard/") ||
            path == "/my-sites" || path.startsWith("/my-sites/") ||
            path == "/home" || path.startsWith("/home/")
    }

    private fun isAuthOrOAuthUrl(uri: Uri): Boolean {
        val host = uri.host?.lowercase(Locale.US) ?: ""
        val path = uri.path?.lowercase(Locale.US) ?: ""
        if (host == "accounts.google.com" || host.endsWith(".accounts.google.com")) return true
        if (host == "oauth2.googleapis.com") return true
        if ((host.endsWith(".firebaseapp.com") || host.endsWith(".web.app")) && path.contains("/__/auth/")) {
            return true
        }
        return path.contains("/oauth2") || path.contains("/auth/callback")
    }

    private fun findCustomTabsProviderPackage(): String? {
        val serviceIntent = Intent("android.support.customtabs.action.CustomTabsService")
        val resolved = packageManager.queryIntentServices(serviceIntent, 0)
        val packages = resolved.mapNotNull { it.serviceInfo?.packageName }.toSet()
        val preferred = listOf(
            "com.android.chrome",
            "com.chrome.beta",
            "com.chrome.dev",
            "com.sec.android.app.sbrowser",
            "org.mozilla.firefox"
        )
        return preferred.firstOrNull { it in packages } ?: packages.firstOrNull()
    }

    private fun openGoogleSignInInCustomTab(rawUrl: String) {
        openInCustomTab(rawUrl.ifBlank { PAGE_ONE_URL }, isAuthFlow = true)
    }

    private fun openInCustomTab(rawUrl: String, isAuthFlow: Boolean) {
        val target = rawUrl.ifBlank { PAGE_ONE_URL }
        if (isAuthFlow) {
            lastGoogleAuthUrl = target
            isGoogleAuthPending = true
            keepAuthFallbackVisible = true
            authFallbackBanner.visibility = View.VISIBLE
        }

        val providerPkg = findCustomTabsProviderPackage()
        if (providerPkg == null) {
            // Keep navigation inside the app's own WebView if no Custom Tabs provider exists
            if (isAuthFlow) isGoogleAuthPending = false
            Toast.makeText(this, "No Custom Tab provider; opening inside app browser.", Toast.LENGTH_SHORT).show()
            openUrlInTab(target, newTab = false, switchTo = true)
            return
        }

        try {
            val customTabsIntent = CustomTabsIntent.Builder()
                .setShowTitle(true)
                .setUrlBarHidingEnabled(true)
                .setShareState(CustomTabsIntent.SHARE_STATE_OFF)
                .setInstantAppsEnabled(false)
                .build()

            customTabsIntent.intent.setPackage(providerPkg)
            customTabsIntent.intent.addFlags(Intent.FLAG_ACTIVITY_NO_HISTORY)
            customTabsIntent.intent.putExtra("com.android.browser.application_id", packageName)
            customTabsIntent.launchUrl(this, Uri.parse(target))
        } catch (_: Exception) {
            if (isAuthFlow) isGoogleAuthPending = false
            openUrlInTab(target, newTab = false, switchTo = true)
        }
    }

    private fun openUrlInTab(
        url: String,
        newTab: Boolean,
        switchTo: Boolean,
        title: String? = null,
        startCountdownSec: Int = 0
    ) {
        if (tabs.isEmpty() || newTab) {
            var created: BrowserTab? = null
            val wv = createConfiguredWebView { created }
            val tab = BrowserTab(
                id = "tab_${tabSeq++}",
                webView = wv,
                url = url,
                title = title ?: Uri.parse(url).host ?: "Tab"
            )
            if (startCountdownSec > 0) {
                tab.timerStartMs = System.currentTimeMillis()
                tab.timerDurationSec = startCountdownSec
                tab.timerCompleted = false
            }
            created = tab
            tabs.add(tab)
            tabContainer.addView(
                wv,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
            )
            if (switchTo || tabs.size == 1) {
                switchToTab(tabs.lastIndex)
            } else {
                wv.visibility = View.GONE
            }
            wv.loadUrl(url)
        } else {
            val cur = activeTab() ?: return
            cur.url = url
            if (title != null) cur.title = title
            cur.webView.loadUrl(url)
        }
        btnTabs.text = tabs.size.toString()
        renderTabStrip()
        if (startCountdownSec > 0) {
            mainHandler.removeCallbacks(timerTicker)
            mainHandler.postDelayed(timerTicker, 1000L)
        }
    }

    private fun switchToTab(index: Int) {
        if (index !in tabs.indices) return
        activeTabIndex = index
        tabs.forEachIndexed { i, tab ->
            tab.webView.visibility = if (i == index) View.VISIBLE else View.GONE
        }
        val active = tabs[index]
        urlInput.setText(if (active.url.startsWith("https://$ASSET_HOST")) "" else active.url)
        btnTabs.text = tabs.size.toString()
        renderTabStrip()
    }

    private fun closeTab(index: Int) {
        if (index !in tabs.indices) return
        val removed = tabs.removeAt(index)
        tabContainer.removeView(removed.webView)
        removed.webView.destroy()
        if (tabs.isEmpty()) {
            activeTabIndex = -1
            openUrlInTab(BUNDLED_START_URL, newTab = true, switchTo = true, title = "R2Y2 Home")
        } else {
            switchToTab(index.coerceAtMost(tabs.lastIndex))
        }
    }

    private fun remainingSeconds(tab: BrowserTab): Int {
        if (tab.timerCompleted || tab.timerDurationSec <= 0 || tab.timerStartMs <= 0L) return 0
        val diffMs = (tab.timerStartMs + tab.timerDurationSec * 1000L) - System.currentTimeMillis()
        if (diffMs <= 0L) {
            tab.timerCompleted = true
            return 0
        }
        return kotlin.math.ceil(diffMs / 1000.0).toInt()
    }

    private fun renderTabStrip() {
        tabStrip.removeAllViews()
        tabs.forEachIndexed { idx, tab ->
            val pill = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(10), dp(5), dp(8), dp(5))
                background = GradientDrawable().apply {
                    cornerRadius = dp(10).toFloat()
                    setColor(if (idx == activeTabIndex) Color.parseColor("#2A2546") else Color.parseColor("#161326"))
                }
                setOnClickListener { switchToTab(idx) }
            }

            val label = TextView(this).apply {
                text = tab.title.take(18)
                setTextColor(Color.WHITE)
                textSize = 11f
            }
            pill.addView(label)

            val rem = remainingSeconds(tab)
            if (rem > 0) {
                val badge = TextView(this).apply {
                    text = " ⏱ ${rem}s"
                    setTextColor(Color.parseColor("#FDE68A"))
                    textSize = 10f
                }
                pill.addView(badge)
            }

            if (tabs.size > 1) {
                val close = TextView(this).apply {
                    text = "  ✕"
                    setTextColor(Color.parseColor("#94A3B8"))
                    textSize = 10f
                    setOnClickListener { closeTab(idx) }
                }
                pill.addView(close)
            }

            val lp = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                marginEnd = dp(6)
            }
            tabStrip.addView(pill, lp)
        }
    }

    private fun showLinkContextMenu(url: String) {
        val options = arrayOf(
            "Open in new tab",
            "Open in new tab & switch",
            "Copy link address",
            "Share link",
            "Open in Custom Tab"
        )
        AlertDialog.Builder(this)
            .setTitle(url.take(64))
            .setItems(options) { _, which ->
                when (which) {
                    0 -> {
                        openUrlInTab(url, newTab = true, switchTo = false, startCountdownSec = TIMER_DURATION_SEC)
                        Toast.makeText(this, "Tab opened in background", Toast.LENGTH_SHORT).show()
                    }
                    1 -> openUrlInTab(url, newTab = true, switchTo = true, startCountdownSec = TIMER_DURATION_SEC)
                    2 -> {
                        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                        cm.setPrimaryClip(ClipData.newPlainText("Link", url))
                        Toast.makeText(this, "Link copied", Toast.LENGTH_SHORT).show()
                    }
                    3 -> {
                        val share = Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(Intent.EXTRA_TEXT, url)
                        }
                        startActivity(Intent.createChooser(share, "Share link"))
                    }
                    4 -> {
                        if (isAuthOrOAuthUrl(Uri.parse(url))) {
                            openGoogleSignInInCustomTab(url)
                        } else {
                            openInCustomTab(url, isAuthFlow = false)
                        }
                    }
                }
            }
            .show()
    }

    private fun showTabsDialog() {
        val labels = tabs.mapIndexed { idx, tab ->
            val rem = remainingSeconds(tab)
            val suffix = if (rem > 0) " [⏱ ${rem}s]" else ""
            val active = if (idx == activeTabIndex) "● " else ""
            "$active${tab.title}$suffix"
        }.toTypedArray()

        AlertDialog.Builder(this)
            .setTitle("Tabs (${tabs.size})")
            .setItems(labels) { _, which -> switchToTab(which) }
            .setPositiveButton("New Tab") { _, _ ->
                openUrlInTab(BUNDLED_START_URL, newTab = true, switchTo = true, title = "R2Y2 Home")
            }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun showMainMenu(anchor: View) {
        val cur = activeTab() ?: return
        val menu = PopupMenu(this, anchor)
        menu.menu.add(0, 1, 0, "New tab")
        menu.menu.add(0, 2, 1, "Continue with Google")
        menu.menu.add(0, 3, 2, "Back to R2Y2 Sites (Page 1)")
        menu.menu.add(0, 4, 3, if (cur.desktopSite) "Desktop site: ON" else "Desktop site: OFF")
        menu.menu.add(0, 5, 4, "Home (Bundled UI)")
        menu.setOnMenuItemClickListener { item ->
            when (item.itemId) {
                1 -> openUrlInTab(BUNDLED_START_URL, newTab = true, switchTo = true, title = "R2Y2 Home")
                2 -> openGoogleSignInInCustomTab(PAGE_ONE_URL)
                3 -> syncAndLoadPageOne()
                4 -> {
                    cur.desktopSite = !cur.desktopSite
                    cur.webView.settings.userAgentString = if (cur.desktopSite) DESKTOP_UA else null
                    cur.webView.settings.loadWithOverviewMode = cur.desktopSite
                    cur.webView.reload()
                }
                5 -> openUrlInTab(BUNDLED_START_URL, newTab = false, switchTo = true, title = "R2Y2 Home")
            }
            true
        }
        menu.show()
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).toInt()

    private inner class PortalBridge {
        @JavascriptInterface
        fun isNativeApp(): Boolean = true

        @JavascriptInterface
        fun getAppVersion(): String = "1.0.24"

        @JavascriptInterface
        fun openUrl(url: String) {
            runOnUiThread { openUrlInTab(url, newTab = false, switchTo = true) }
        }

        @JavascriptInterface
        fun openUrlInNewTab(url: String) {
            runOnUiThread { openUrlInTab(url, newTab = true, switchTo = true) }
        }

        @JavascriptInterface
        fun openUrlInNewTabWithTimer(url: String, durationSec: Int) {
            runOnUiThread {
                openUrlInTab(url, newTab = true, switchTo = true, startCountdownSec = durationSec)
            }
        }

        @JavascriptInterface
        fun openUrlInBackgroundTab(url: String) {
            runOnUiThread {
                openUrlInTab(url, newTab = true, switchTo = false, startCountdownSec = TIMER_DURATION_SEC)
            }
        }

        @JavascriptInterface
        fun openGoogleSignIn(authUrl: String) {
            runOnUiThread { openGoogleSignInInCustomTab(authUrl.ifBlank { PAGE_ONE_URL }) }
        }

        @JavascriptInterface
        fun returnToPageOne() {
            runOnUiThread {
                isGoogleAuthPending = false
                syncAndLoadPageOne()
            }
        }
    }
}
