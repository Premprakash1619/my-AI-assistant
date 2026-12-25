package com.personal.aiassistant

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build

class AssistantApp : Application() {

    companion object {
        const val CHANNEL_SERVICE = "assistant_service_channel"
        const val CHANNEL_CALLS = "assistant_calls_channel"
        const val PREFS_NAME = "personal_ai_assistant_prefs"
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannels()
    }

    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java) ?: return

            val serviceChannel = NotificationChannel(
                CHANNEL_SERVICE,
                "AI Assistant Background Service",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Keeps your AI assistant ready to announce and lift incoming phone calls."
                setShowBadge(false)
            }

            val callChannel = NotificationChannel(
                CHANNEL_CALLS,
                "Incoming Call Voice Control",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Quick Answer, Mute, and Decline controls for incoming calls."
                enableVibration(true)
            }

            nm.createNotificationChannel(serviceChannel)
            nm.createNotificationChannel(callChannel)
        }
    }
}
