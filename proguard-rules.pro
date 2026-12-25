# Keep JavascriptInterface bridge methods intact
-keepclassmembers class com.personal.aiassistant.AssistantBridge {
    @android.webkit.JavascriptInterface <methods>;
}
