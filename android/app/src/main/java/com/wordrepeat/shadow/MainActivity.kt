package com.wordrepeat.shadow

import android.annotation.SuppressLint
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewAssetLoader
import java.util.ArrayDeque
import java.util.Locale
import java.util.UUID

class MainActivity : AppCompatActivity(), TextToSpeech.OnInitListener {

    private lateinit var webView: WebView
    private var textToSpeech: TextToSpeech? = null
    private var ttsReady = false
    private var ttsEnginePass = 0

    private data class PendingSpeak(val text: String, val langTag: String)

    private val speakQueue = ArrayDeque<PendingSpeak>()

    /** 用 https 域加载 assets，避免 file:// + ES module 的 CORS 白屏 */
    private lateinit var assetLoader: WebViewAssetLoader

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        setContentView(webView)

        initTextToSpeech(GOOGLE_TTS_ENGINE)

        assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mediaPlaybackRequiresUserGesture = false
        }

        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest,
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            @Deprecated("Deprecated in Java")
            override fun shouldInterceptRequest(
                view: WebView,
                url: String,
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(android.net.Uri.parse(url))
            }

            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                return false
            }
        }

        webView.addJavascriptInterface(TtsBridge(this), "AndroidTts")
        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        finish()
                    }
                }
            },
        )
    }

    private fun initTextToSpeech(engine: String?) {
        textToSpeech?.shutdown()
        textToSpeech = if (engine == null) {
            TextToSpeech(applicationContext, this)
        } else {
            TextToSpeech(applicationContext, this, engine)
        }
    }

    override fun onInit(status: Int) {
        ttsReady = status == TextToSpeech.SUCCESS
        if (!ttsReady) {
            if (ttsEnginePass == 0) {
                ttsEnginePass = 1
                Log.w(TAG, "Preferred TTS engine failed status=$status, retry default")
                initTextToSpeech(null)
                return
            }
            Log.w(TAG, "TextToSpeech init failed status=$status")
            speakQueue.clear()
            notifyJsTtsDone(false)
            return
        }
        val tts = textToSpeech ?: return
        tts.setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build(),
        )
        tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) = Unit

            override fun onDone(utteranceId: String?) {
                if (utteranceId?.startsWith("warmup-") == true) return
                notifyJsTtsDone(true)
                pumpSpeakQueue()
            }

            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                if (utteranceId?.startsWith("warmup-") == true) return
                notifyJsTtsDone(false)
                pumpSpeakQueue()
            }

            override fun onError(utteranceId: String?, errorCode: Int) {
                if (utteranceId?.startsWith("warmup-") == true) return
                Log.w(TAG, "TTS onError id=$utteranceId code=$errorCode")
                notifyJsTtsDone(false)
                pumpSpeakQueue()
            }
        })
        pumpSpeakQueue()
    }

    fun isTtsReady(): Boolean = ttsReady

    fun warmupTts() {
        if (!ttsReady) return
        val tts = textToSpeech ?: return
        val utteranceId = "warmup-${UUID.randomUUID()}"
        tts.speak("\u200b", TextToSpeech.QUEUE_FLUSH, ttsParams(), utteranceId)
    }

    fun speakFromJs(text: String, langTag: String) {
        if (text.isBlank()) {
            notifyJsTtsDone(false)
            return
        }
        if (!ttsReady) {
            speakQueue.add(PendingSpeak(text, langTag))
            return
        }
        performSpeak(text, langTag)
    }

    private fun pumpSpeakQueue() {
        if (!ttsReady || speakQueue.isEmpty()) return
        val item = speakQueue.removeFirst()
        performSpeak(item.text, item.langTag)
    }

    private fun performSpeak(text: String, langTag: String) {
        val tts = textToSpeech ?: run {
            notifyJsTtsDone(false)
            return
        }
        val locale = localeForTag(langTag)
        var result = tts.setLanguage(locale)
        if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
            val fallback = if (langTag.startsWith("zh", ignoreCase = true)) Locale.ENGLISH else Locale.CHINESE
            result = tts.setLanguage(fallback)
        }
        if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
            Log.w(TAG, "TTS language missing for $langTag")
            promptInstallTtsData()
            notifyJsTtsDone(false)
            return
        }
        val utteranceId = UUID.randomUUID().toString()
        tts.stop()
        val speakResult = tts.speak(text, TextToSpeech.QUEUE_FLUSH, ttsParams(), utteranceId)
        if (speakResult != TextToSpeech.SUCCESS) {
            Log.w(TAG, "TTS speak rejected result=$speakResult")
            notifyJsTtsDone(false)
        }
    }

    private fun localeForTag(tag: String): Locale {
        val normalized = tag.replace('_', '-')
        val parsed = Locale.forLanguageTag(normalized)
        if (!parsed.language.isNullOrEmpty()) return parsed
        return if (tag.startsWith("zh", ignoreCase = true)) Locale.SIMPLIFIED_CHINESE else Locale.US
    }

    private fun ttsParams(): Bundle {
        val params = Bundle()
        params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC)
        return params
    }

    private fun promptInstallTtsData() {
        try {
            val intent = Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA)
            startActivity(intent)
        } catch (e: Exception) {
            Log.w(TAG, "Cannot open TTS data installer", e)
        }
    }

    private fun notifyJsTtsDone(success: Boolean) {
        runOnUiThread {
            webView.evaluateJavascript(
                "(function(){ if (window.__onTtsDone) window.__onTtsDone(${success}); })();",
                null,
            )
        }
    }

    override fun onDestroy() {
        textToSpeech?.stop()
        textToSpeech?.shutdown()
        webView.destroy()
        super.onDestroy()
    }

    companion object {
        private const val TAG = "WordShadowTts"
        private const val GOOGLE_TTS_ENGINE = "com.google.android.tts"
    }
}
