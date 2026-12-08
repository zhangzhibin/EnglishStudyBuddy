# WebView JS 接口需保留（release 若开启混淆时使用）
-keepclassmembers class com.wordrepeat.shadow.TtsBridge {
    @android.webkit.JavascriptInterface <methods>;
}
