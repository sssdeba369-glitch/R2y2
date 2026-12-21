# Keep JavascriptInterface bridge methods used by the bundled R2Y2 Fast Portal UI
-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
