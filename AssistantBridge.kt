package com.personal.aiassistant

import android.content.Context
import android.content.Intent
import android.os.Build
import android.webkit.JavascriptInterface
import androidx.core.content.ContextCompat
import org.json.JSONObject

class AssistantBridge(private val context: Context, private val requestPermsCallback: () -> Unit) {

    @JavascriptInterface
    fun isNativeApp(): Boolean = true

    @JavascriptInterface
    fun speak(text: String, lang: String) {
        val intent = Intent(context, CallAssistantService::class.java).apply {
            action = CallAssistantService.ACTION_SPEAK
            putExtra(CallAssistantService.EXTRA_TEXT, text)
            putExtra(CallAssistantService.EXTRA_LANG, lang)
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ContextCompat.startForegroundService(context, intent)
            } else {
                context.startService(intent)
            }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun answerCall(): Boolean = CallController.answerCall(context)

    @JavascriptInterface
    fun declineCall(): Boolean = CallController.declineCall(context)

    @JavascriptInterface
    fun setMuted(muted: Boolean): Boolean = CallController.setMuted(context, muted)

    @JavascriptInterface
    fun setSpeaker(enabled: Boolean): Boolean = CallController.setSpeaker(context, enabled)

    @JavascriptInterface
    fun launchApp(nameOrUrl: String): Boolean = CallController.launchApp(context, nameOrUrl)

    @JavascriptInterface
    fun setCallSettings(json: String) {
        try {
            val obj = JSONObject(json)
            val prefs = context.getSharedPreferences(AssistantApp.PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().apply {
                if (obj.has("assistantName")) putString("assistant_name", obj.optString("assistantName", "Nova"))
                if (obj.has("language")) putString("language", obj.optString("language", "en-US"))
                if (obj.has("voiceGender")) putString("voice_gender", obj.optString("voiceGender", "female"))
                if (obj.has("autoAnswer")) putBoolean("auto_answer", obj.optBoolean("autoAnswer", false))
                if (obj.has("autoAnswerDelay")) putInt("auto_answer_delay", obj.optInt("autoAnswerDelay", 5))
                if (obj.has("autoSpeaker")) putBoolean("auto_speaker", obj.optBoolean("autoSpeaker", true))
                if (obj.has("announceCalls")) putBoolean("announce_calls", obj.optBoolean("announceCalls", true))
                apply()
            }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun requestPermissions() {
        requestPermsCallback()
    }

    @JavascriptInterface
    fun startBackgroundService() {
        val intent = Intent(context, CallAssistantService::class.java)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ContextCompat.startForegroundService(context, intent)
            } else {
                context.startService(intent)
            }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun stopBackgroundService() {
        context.stopService(Intent(context, CallAssistantService::class.java))
    }
}
