package com.wordrepeat.shadow

import android.webkit.JavascriptInterface

/** 供 H5 调用的系统 TTS 桥 */
class TtsBridge(private val activity: MainActivity) {

    @JavascriptInterface
    fun isReady(): Boolean = activity.isTtsReady()

    @JavascriptInterface
    fun warmup() {
        activity.runOnUiThread { activity.warmupTts() }
    }

    @JavascriptInterface
    fun speak(text: String, lang: String) {
        activity.runOnUiThread {
            activity.speakFromJs(text, lang)
        }
    }
}
