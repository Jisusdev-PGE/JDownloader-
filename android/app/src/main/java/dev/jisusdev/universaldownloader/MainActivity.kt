package dev.jisusdev.universaldownloader

import android.app.Activity
import android.app.AlertDialog
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import android.content.Context
import android.text.InputType
import android.view.Gravity

class MainActivity : Activity() {
    private lateinit var root: LinearLayout
    private var webView: WebView? = null
    private val prefs by lazy { getSharedPreferences("ud_settings", Context.MODE_PRIVATE) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        showServerSetup()
    }

    private fun showServerSetup() {
        val saved = prefs.getString("server_url", "") ?: ""
        val input = EditText(this).apply {
            hint = "https://tu-servidor.com"
            setSingleLine(true)
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
            setText(saved)
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 18, 32, 8)
            addView(TextView(this@MainActivity).apply {
                text = "Introduce la dirección HTTPS donde está alojado Universal Downloader. La APK es el cliente; el backend debe estar desplegado."
                textSize = 14f
            })
            addView(input)
        }
        AlertDialog.Builder(this)
            .setTitle("Conectar con Universal Downloader")
            .setView(content)
            .setCancelable(false)
            .setPositiveButton("Conectar") { _, _ ->
                val url = normalizeUrl(input.text.toString())
                if (url == null) {
                    Toast.makeText(this, "Introduce una URL HTTPS válida.", Toast.LENGTH_LONG).show()
                    showServerSetup()
                } else {
                    prefs.edit().putString("server_url", url).apply()
                    openServer(url)
                }
            }
            .setNeutralButton("Cambiar servidor") { _, _ -> showServerSetup() }
            .show()
    }

    private fun normalizeUrl(raw: String): String? {
        val value = raw.trim().trimEnd('/')
        if (!value.startsWith("https://", ignoreCase = true)) return null
        if (value.contains("@") || value.contains(" ") || value.length > 2000) return null
        return value
    }

    private fun openServer(url: String) {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(0xFF0B0D12.toInt())
        }
        val bar = TextView(this).apply {
            text = "UNIVERSAL DOWNLOADER   ·   ⋮"
            setTextColor(0xFFFFFFFF.toInt())
            textSize = 13f
            gravity = Gravity.CENTER_VERTICAL
            setPadding(18, 14, 18, 14)
            setOnClickListener { showServerSetup() }
        }
        root.addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        val view = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            webViewClient = WebViewClient()
            webChromeClient = WebChromeClient()
            setBackgroundColor(0xFF0B0D12.toInt())
        }
        webView = view
        root.addView(view, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)
        view.loadUrl(url)
    }

    @Deprecated("Deprecated in Android API")
    override fun onBackPressed() {
        val view = webView
        if (view != null && view.canGoBack()) view.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        webView?.destroy()
        webView = null
        super.onDestroy()
    }
}
