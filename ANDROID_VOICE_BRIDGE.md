# 🎙️ Android app: voice listening bridge

The web app now listens through the **phone's own speech recognition** when the Android app offers it.
Android's WebView usually can't use the browser's speech recognition, so without this bridge, voice in the
app only works with *private listening* (the on-device model), which is slow on most phones.

The web side is already live. This is the part to add to the Android app.

## What the web app calls

The app already exposes `window.RBNative` (with `micStatus()`, `requestMic()` and so on). Add three methods to the
same JavaScript interface:

| Method | What it does |
|---|---|
| `speechStart(lang: String, continuous: Boolean)` | Start listening. `lang` is a BCP-47 tag such as `en-IN`, `hi-IN` or `ar-AE`. `continuous` is `true` while the user holds the button. |
| `speechStop()` | Stop listening and deliver the final result (the user let go of the button, or tapped the orb). |
| `speechCancel()` | Stop listening and throw the result away. |

## What the app sends back

Call `window.rbvNativeSpeech(...)` with a JSON string:

| Event | JSON |
|---|---|
| Partial words while speaking | `{"type":"partial","text":"open the"}` |
| Final result | `{"type":"final","text":"open the balance sheet","alts":["open the balance sheets"]}` |
| Listening ended | `{"type":"end"}` |
| Error | `{"type":"error","error":"no-match"}` (or `speech-timeout`, `not-allowed`, `network`, …) |

`alts` are the recogniser's other guesses. The web app uses them to ask "Did you mean 15,000 or 50,000?" when an
amount is unclear, so please send them.

## Kotlin (inside the existing JavaScript interface class)

```kotlin
// Needs <uses-permission android:name="android.permission.RECORD_AUDIO"/> (already requested for voice entry)
// and, for Android 11+, inside <queries> in the manifest:
//   <intent><action android:name="android.speech.RecognitionService" /></intent>

private var recognizer: SpeechRecognizer? = null

private fun sendToPage(json: String) {
    val quoted = org.json.JSONObject.quote(json)
    webView.post { webView.evaluateJavascript("window.rbvNativeSpeech && window.rbvNativeSpeech($quoted)", null) }
}

@JavascriptInterface
fun speechStart(lang: String, continuous: Boolean) {
    activity.runOnUiThread {
        recognizer?.destroy()
        if (!SpeechRecognizer.isRecognitionAvailable(activity)) {
            sendToPage("""{"type":"error","error":"not-available"}"""); return@runOnUiThread
        }
        recognizer = SpeechRecognizer.createSpeechRecognizer(activity).apply {
            setRecognitionListener(object : RecognitionListener {
                override fun onPartialResults(b: Bundle) {
                    val t = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: return
                    sendToPage(org.json.JSONObject().put("type", "partial").put("text", t).toString())
                }
                override fun onResults(b: Bundle) {
                    val all = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) ?: arrayListOf()
                    val o = org.json.JSONObject().put("type", "final").put("text", all.firstOrNull() ?: "")
                        .put("alts", org.json.JSONArray(all.drop(1)))
                    sendToPage(o.toString()); sendToPage("""{"type":"end"}""")
                }
                override fun onError(error: Int) {
                    val name = when (error) {
                        SpeechRecognizer.ERROR_NO_MATCH -> "no-match"
                        SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "speech-timeout"
                        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "not-allowed"
                        SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "network"
                        else -> "error-$error"
                    }
                    sendToPage("""{"type":"error","error":"$name"}""")
                }
                override fun onReadyForSpeech(p: Bundle?) {}
                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(v: Float) {}
                override fun onBufferReceived(b: ByteArray?) {}
                override fun onEndOfSpeech() {}
                override fun onEvent(t: Int, p: Bundle?) {}
            })
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true) // use on-phone recognition where the phone has it
            if (continuous) putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 10000L)
        }
        recognizer?.startListening(intent)
    }
}

@JavascriptInterface
fun speechStop() { activity.runOnUiThread { recognizer?.stopListening() } }

@JavascriptInterface
fun speechCancel() { activity.runOnUiThread { recognizer?.cancel() } }
```

## Notes
- On most phones, Android's speech recognition is Google's service. The web app tells the user this before the
  first use, the same way it does for the browser. `EXTRA_PREFER_OFFLINE` keeps it on the phone where the phone
  has offline speech packs installed.
- Once this is in the app, nothing else needs to change on the web side. The app detects `RBNative.speechStart`
  by itself, and settings then show "Phone speech recognition".
- Destroy the recogniser in the activity's `onDestroy()`.
