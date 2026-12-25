package com.personal.aiassistant

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.provider.ContactsContract
import android.telecom.TelecomManager
import androidx.core.content.ContextCompat

object CallController {

    private val APP_PACKAGES = mapOf(
        "youtube" to "com.google.android.youtube",
        "spotify" to "com.spotify.music",
        "whatsapp" to "com.whatsapp",
        "telegram" to "org.telegram.messenger",
        "gmail" to "com.google.android.gm",
        "maps" to "com.google.android.apps.maps",
        "google maps" to "com.google.android.apps.maps",
        "netflix" to "com.netflix.mediaclient",
        "zoom" to "us.zoom.videomeetings",
        "chrome" to "com.android.chrome",
        "calculator" to "com.google.android.calculator"
    )

    @Suppress("DEPRECATION")
    fun answerCall(context: Context): Boolean {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.ANSWER_PHONE_CALLS)
            != PackageManager.PERMISSION_GRANTED
        ) {
            return false
        }
        return try {
            val tm = context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager ?: return false
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                tm.acceptRingingCall()
                val prefs = context.getSharedPreferences(AssistantApp.PREFS_NAME, Context.MODE_PRIVATE)
                if (prefs.getBoolean("auto_speaker", true)) {
                    setSpeaker(context, true)
                }
                true
            } else {
                false
            }
        } catch (_: SecurityException) {
            false
        } catch (_: Exception) {
            false
        }
    }

    @Suppress("DEPRECATION")
    fun declineCall(context: Context): Boolean {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.ANSWER_PHONE_CALLS)
            != PackageManager.PERMISSION_GRANTED
        ) {
            return false
        }
        return try {
            val tm = context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager ?: return false
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                tm.endCall()
            } else {
                false
            }
        } catch (_: SecurityException) {
            false
        } catch (_: Exception) {
            false
        }
    }

    fun setMuted(context: Context, muted: Boolean): Boolean {
        return try {
            val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return false
            am.isMicrophoneMute = muted
            true
        } catch (_: Exception) {
            false
        }
    }

    fun toggleMute(context: Context): Boolean {
        val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return false
        val next = !am.isMicrophoneMute
        am.isMicrophoneMute = next
        return next
    }

    @Suppress("DEPRECATION")
    fun setSpeaker(context: Context, enabled: Boolean): Boolean {
        return try {
            val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return false
            am.mode = AudioManager.MODE_IN_CALL
            am.isSpeakerphoneOn = enabled
            true
        } catch (_: Exception) {
            false
        }
    }

    fun resolveCallerName(context: Context, rawNumber: String?): String {
        val number = rawNumber?.trim().orEmpty()
        if (number.isEmpty()) return "Unknown caller"
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS)
            != PackageManager.PERMISSION_GRANTED
        ) {
            return number
        }
        return try {
            val uri = Uri.withAppendedPath(
                ContactsContract.PhoneLookup.CONTENT_FILTER_URI,
                Uri.encode(number)
            )
            context.contentResolver.query(
                uri,
                arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME),
                null,
                null,
                null
            )?.use { cursor ->
                if (cursor.moveToFirst()) {
                    cursor.getString(0)?.takeIf { it.isNotBlank() } ?: number
                } else {
                    number
                }
            } ?: number
        } catch (_: Exception) {
            number
        }
    }

    fun launchApp(context: Context, nameOrUrl: String): Boolean {
        val clean = nameOrUrl.trim()
        if (clean.isEmpty()) return false
        return try {
            if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("tel:")) {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(clean)).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
                return true
            }
            val key = clean.lowercase()
            val pkg = APP_PACKAGES[key]
            if (pkg != null) {
                val launch = context.packageManager.getLaunchIntentForPackage(pkg)
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    context.startActivity(launch)
                    return true
                }
            }
            // Fallback: search installed launcher apps by display label
            val mainIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            val apps = context.packageManager.queryIntentActivities(mainIntent, 0)
            val match = apps.firstOrNull {
                it.loadLabel(context.packageManager).toString().contains(clean, ignoreCase = true)
            }
            if (match != null) {
                val launch = context.packageManager.getLaunchIntentForPackage(match.activityInfo.packageName)
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    context.startActivity(launch)
                    return true
                }
            }
            false
        } catch (_: Exception) {
            false
        }
    }
}
