package com.personal.aiassistant

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class CallActionReceiver : BroadcastReceiver() {

    companion object {
        const val ACTION_ANSWER = "com.personal.aiassistant.ACTION_ANSWER"
        const val ACTION_DECLINE = "com.personal.aiassistant.ACTION_DECLINE"
        const val ACTION_MUTE = "com.personal.aiassistant.ACTION_MUTE"
        const val ACTION_STOP_SERVICE = "com.personal.aiassistant.ACTION_STOP_SERVICE"
    }

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            ACTION_ANSWER -> CallController.answerCall(context)
            ACTION_DECLINE -> CallController.declineCall(context)
            ACTION_MUTE -> CallController.toggleMute(context)
            ACTION_STOP_SERVICE -> context.stopService(Intent(context, CallAssistantService::class.java))
        }
    }
}
