package com.personal.aiassistant

import android.Manifest
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.telephony.PhoneStateListener
import android.telephony.TelephonyCallback
import android.telephony.TelephonyManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import java.util.Locale

class CallAssistantService : Service(), TextToSpeech.OnInitListener {

    companion object {
        const val NOTIF_SERVICE_ID = 101
        const val NOTIF_CALL_ID = 102
        const val ACTION_SPEAK = "com.personal.aiassistant.ACTION_SPEAK"
        const val EXTRA_TEXT = "text"
        const val EXTRA_LANG = "lang"
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var speechRecognizer: SpeechRecognizer? = null
    private var telephonyManager: TelephonyManager? = null
    private var telephonyCallback: Any? = null
    @Suppress("DEPRECATION")
    private var phoneStateListener: PhoneStateListener? = null

    private var isRinging = false
    private var autoAnswerRunnable: Runnable? = null
    private var activeCallerName = "Unknown caller"

    override fun onCreate() {
        super.onCreate()
        startAsForeground()
        tts = TextToSpeech(this, this)
        registerCallListener()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_SPEAK) {
            val text = intent.getStringExtra(EXTRA_TEXT).orEmpty()
            val lang = intent.getStringExtra(EXTRA_LANG).orEmpty()
            if (text.isNotBlank()) speakText(text, lang, listenAfter = false)
        }
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        cancelAutoAnswer()
        stopVoiceListening()
        unregisterCallListener()
        tts?.stop()
        tts?.shutdown()
        super.onDestroy()
    }

    override fun onInit(status: Int) {
        ttsReady = (status == TextToSpeech.SUCCESS)
        if (ttsReady) {
            applyTtsPreferences()
            tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}
                override fun onDone(utteranceId: String?) {
                    if (utteranceId == "CALL_ANNOUNCE" && isRinging) {
                        mainHandler.post { startVoiceListening() }
                    }
                }
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    if (utteranceId == "CALL_ANNOUNCE" && isRinging) {
                        mainHandler.post { startVoiceListening() }
                    }
                }
            })
        }
    }

    private fun startAsForeground() {
        val notif = buildServiceNotification("Ready to announce & lift incoming calls")
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val hasMic = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) ==
                    PackageManager.PERMISSION_GRANTED
                if (hasMic) {
                    startForeground(
                        NOTIF_SERVICE_ID,
                        notif,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                    )
                } else {
                    startForeground(NOTIF_SERVICE_ID, notif)
                }
            } else {
                startForeground(NOTIF_SERVICE_ID, notif)
            }
        } catch (_: Exception) {
            try {
                startForeground(NOTIF_SERVICE_ID, notif)
            } catch (_: Exception) {
                // Ignore if OS blocks foreground launch temporarily
            }
        }
    }

    private fun buildServiceNotification(statusText: String): Notification {
        val openIntent = Intent(this, MainActivity::class.java)
        val openPi = PendingIntent.getActivity(
            this, 0, openIntent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val stopIntent = Intent(this, CallActionReceiver::class.java).apply {
            action = CallActionReceiver.ACTION_STOP_SERVICE
        }
        val stopPi = PendingIntent.getBroadcast(
            this, 1, stopIntent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val assistantName = getPrefs().getString("assistant_name", "Nova") ?: "Nova"

        return NotificationCompat.Builder(this, AssistantApp.CHANNEL_SERVICE)
            .setSmallIcon(R.drawable.ic_assistant)
            .setContentTitle("$assistantName AI Assistant")
            .setContentText(statusText)
            .setContentIntent(openPi)
            .setOngoing(true)
            .addAction(0, "Stop", stopPi)
            .build()
    }

    private fun showIncomingCallNotification(caller: String) {
        val answerPi = PendingIntent.getBroadcast(
            this, 10,
            Intent(this, CallActionReceiver::class.java).setAction(CallActionReceiver.ACTION_ANSWER),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val mutePi = PendingIntent.getBroadcast(
            this, 11,
            Intent(this, CallActionReceiver::class.java).setAction(CallActionReceiver.ACTION_MUTE),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val declinePi = PendingIntent.getBroadcast(
            this, 12,
            Intent(this, CallActionReceiver::class.java).setAction(CallActionReceiver.ACTION_DECLINE),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val notif = NotificationCompat.Builder(this, AssistantApp.CHANNEL_CALLS)
            .setSmallIcon(R.drawable.ic_assistant)
            .setContentTitle("Incoming call: $caller")
            .setContentText("Say \"lift\", \"pickup\", \"answer\", \"mute\", or \"decline\"")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setOngoing(true)
            .addAction(0, "Lift / Answer", answerPi)
            .addAction(0, "Mute", mutePi)
            .addAction(0, "Decline", declinePi)
            .build()

        val nm = getSystemService(NotificationManager::class.java)
        nm?.notify(NOTIF_CALL_ID, notif)
    }

    private fun clearIncomingCallNotification() {
        val nm = getSystemService(NotificationManager::class.java)
        nm?.cancel(NOTIF_CALL_ID)
    }

    private fun registerCallListener() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE)
            != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }
        telephonyManager = getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val cb = object : TelephonyCallback(), TelephonyCallback.CallStateListener {
                    override fun onCallStateChanged(state: Int) {
                        handleCallState(state, null)
                    }
                }
                telephonyCallback = cb
                telephonyManager?.registerTelephonyCallback(mainExecutor, cb)
            } else {
                @Suppress("DEPRECATION")
                val listener = object : PhoneStateListener() {
                    @Deprecated("Deprecated in Java")
                    override fun onCallStateChanged(state: Int, phoneNumber: String?) {
                        handleCallState(state, phoneNumber)
                    }
                }
                phoneStateListener = listener
                @Suppress("DEPRECATION")
                telephonyManager?.listen(listener, PhoneStateListener.LISTEN_CALL_STATE)
            }
        } catch (_: SecurityException) {
        }
    }

    private fun unregisterCallListener() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                (telephonyCallback as? TelephonyCallback)?.let {
                    telephonyManager?.unregisterTelephonyCallback(it)
                }
            } else {
                @Suppress("DEPRECATION")
                phoneStateListener?.let {
                    telephonyManager?.listen(it, PhoneStateListener.LISTEN_NONE)
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun handleCallState(state: Int, incomingNumber: String?) {
        val prefs = getPrefs()
        when (state) {
            TelephonyManager.CALL_STATE_RINGING -> {
                if (isRinging) return
                isRinging = true
                activeCallerName = CallController.resolveCallerName(this, incomingNumber)
                showIncomingCallNotification(activeCallerName)

                val announceEnabled = prefs.getBoolean("announce_calls", true)
                if (announceEnabled) {
                    val prompt = "Incoming call from $activeCallerName. Say lift, pickup, answer, mute, speaker, or decline."
                    speakText(prompt, prefs.getString("language", "en-US").orEmpty(), listenAfter = true)
                } else {
                    mainHandler.post { startVoiceListening() }
                }

                // Optional auto-answer delay
                val autoAnswer = prefs.getBoolean("auto_answer", false)
                val delaySec = prefs.getInt("auto_answer_delay", 5).coerceIn(2, 20)
                if (autoAnswer) {
                    cancelAutoAnswer()
                    autoAnswerRunnable = Runnable {
                        if (isRinging) {
                            val ok = CallController.answerCall(this)
                            if (ok) speakText("Call from $activeCallerName answered automatically.", "", false)
                        }
                    }
                    mainHandler.postDelayed(autoAnswerRunnable!!, delaySec * 1000L)
                }
            }

            TelephonyManager.CALL_STATE_OFFHOOK -> {
                isRinging = false
                cancelAutoAnswer()
                // Keep listening briefly during active call for mute/speaker/end commands
            }

            TelephonyManager.CALL_STATE_IDLE -> {
                isRinging = false
                cancelAutoAnswer()
                stopVoiceListening()
                clearIncomingCallNotification()
            }
        }
    }

    private fun cancelAutoAnswer() {
        autoAnswerRunnable?.let { mainHandler.removeCallbacks(it) }
        autoAnswerRunnable = null
    }

    private fun applyTtsPreferences() {
        val prefs = getPrefs()
        val langTag = prefs.getString("language", "en-US").orEmpty().ifBlank { "en-US" }
        val gender = prefs.getString("voice_gender", "female").orEmpty()
        try {
            val locale = Locale.forLanguageTag(langTag)
            tts?.language = locale
            tts?.setPitch(if (gender == "male") 0.85f else 1.12f)
            tts?.setSpeechRate(1.0f)
        } catch (_: Exception) {
        }
    }

    private fun speakText(text: String, langOverride: String, listenAfter: Boolean) {
        if (!ttsReady) {
            if (listenAfter && isRinging) mainHandler.postDelayed({ startVoiceListening() }, 900)
            return
        }
        applyTtsPreferences()
        if (langOverride.isNotBlank()) {
            try {
                tts?.language = Locale.forLanguageTag(langOverride)
            } catch (_: Exception) {
            }
        }
        val params = Bundle()
        val id = if (listenAfter) "CALL_ANNOUNCE" else "GENERAL_${System.currentTimeMillis()}"
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, params, id)
    }

    private fun startVoiceListening() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) return

        mainHandler.post {
            try {
                stopVoiceListening()
                speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
                    setRecognitionListener(object : RecognitionListener {
                        override fun onReadyForSpeech(params: Bundle?) {}
                        override fun onBeginningOfSpeech() {}
                        override fun onRmsChanged(rmsdB: Float) {}
                        override fun onBufferReceived(buffer: ByteArray?) {}
                        override fun onEndOfSpeech() {}
                        override fun onError(error: Int) {
                            if (isRinging) {
                                mainHandler.postDelayed({ if (isRinging) startVoiceListening() }, 800)
                            }
                        }

                        override fun onResults(results: Bundle?) {
                            val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                            val heard = matches?.firstOrNull().orEmpty().lowercase()
                            handleVoiceCallCommand(heard)
                        }

                        override fun onPartialResults(partialResults: Bundle?) {
                            val matches = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                            val heard = matches?.firstOrNull().orEmpty().lowercase()
                            if (heard.contains("lift") || heard.contains("pickup") ||
                                heard.contains("answer") || heard.contains("decline") ||
                                heard.contains("mute")
                            ) {
                                handleVoiceCallCommand(heard)
                            }
                        }

                        override fun onEvent(eventType: Int, params: Bundle?) {}
                    })
                }
                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE, getPrefs().getString("language", "en-US"))
                }
                speechRecognizer?.startListening(intent)
            } catch (_: Exception) {
            }
        }
    }

    private fun stopVoiceListening() {
        mainHandler.post {
            try {
                speechRecognizer?.stopListening()
                speechRecognizer?.cancel()
                speechRecognizer?.destroy()
                speechRecognizer = null
            } catch (_: Exception) {
            }
        }
    }

    private fun handleVoiceCallCommand(heard: String) {
        if (heard.isBlank()) return
        when {
            Regex("\\b(lift|pickup|pick up|answer|accept|take|hello|எடு|उठाओ)\\b").containsMatchIn(heard) -> {
                cancelAutoAnswer()
                val ok = CallController.answerCall(this)
                stopVoiceListening()
                if (ok) speakText("Call answered.", "", false)
            }

            Regex("\\b(decline|reject|cut|end|hang up|நிராகரி|काटो)\\b").containsMatchIn(heard) -> {
                cancelAutoAnswer()
                val ok = CallController.declineCall(this)
                stopVoiceListening()
                clearIncomingCallNotification()
                if (ok) speakText("Call declined.", "", false)
            }

            Regex("\\b(unmute)\\b").containsMatchIn(heard) -> {
                CallController.setMuted(this, false)
                speakText("Microphone unmuted.", "", false)
            }

            Regex("\\b(mute|ம்யூட்|म्यूट)\\b").containsMatchIn(heard) -> {
                CallController.setMuted(this, true)
                speakText("Microphone muted.", "", false)
            }

            Regex("\\b(speaker|loudspeaker)\\b").containsMatchIn(heard) -> {
                CallController.setSpeaker(this, true)
                speakText("Speakerphone on.", "", false)
            }

            else -> {
                if (isRinging) mainHandler.postDelayed({ if (isRinging) startVoiceListening() }, 700)
            }
        }
    }

    private fun getPrefs() = getSharedPreferences(AssistantApp.PREFS_NAME, Context.MODE_PRIVATE)
}
