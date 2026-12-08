import { ref } from 'vue'
import { SPEECH_RECOG } from '../config/speechRecognition'
import { matchTargetWord } from '../utils/matchWord'
import type { BrowserSpeechRecognition, BrowserSpeechRecognitionCtor } from '../types/web-speech-recognition'

export type RecogFeedbackKind = 'idle' | 'listening' | 'success' | 'retry' | 'error'

function getRecognitionCtor(): BrowserSpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as Window
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function isWebSpeechRecogAvailable(): boolean {
  return Boolean(getRecognitionCtor()) && SPEECH_RECOG.enabled
}

export const recognitionListening = ref(false)
export const recogFeedback = ref('')
export const recogFeedbackKind = ref<RecogFeedbackKind>('idle')
export const recognitionBlockedReason = ref('')

let recognition: BrowserSpeechRecognition | null = null
let listenTimer: ReturnType<typeof setTimeout> | null = null
let autoAdvanceTimer: ReturnType<typeof setTimeout> | null = null

function clearListenTimer(): void {
  if (listenTimer) {
    clearTimeout(listenTimer)
    listenTimer = null
  }
}

function clearAutoAdvanceTimer(): void {
  if (autoAdvanceTimer) {
    clearTimeout(autoAdvanceTimer)
    autoAdvanceTimer = null
  }
}

export function stopRecognition(): void {
  clearListenTimer()
  clearAutoAdvanceTimer()
  recognitionListening.value = false
  if (!recognition) return
  try {
    recognition.abort()
  } catch {
    try {
      recognition.stop()
    } catch {
      /* ignore */
    }
  }
}

export function resetRecognitionUi(): void {
  stopRecognition()
  recogFeedback.value = ''
  recogFeedbackKind.value = 'idle'
  recognitionBlockedReason.value = ''
}

function ensureRecognition(): BrowserSpeechRecognition | null {
  const Ctor = getRecognitionCtor()
  if (!Ctor || !SPEECH_RECOG.enabled) return null
  if (!recognition) {
    recognition = new Ctor()
    recognition.lang = SPEECH_RECOG.lang
    recognition.continuous = false
    recognition.interimResults = true
    recognition.maxAlternatives = 3
  }
  return recognition
}

export type OnMatchCallback = () => void

/**
 * 跟读阶段：点击开始聆听并对照目标词
 */
export function listenWithWebSpeech(targetEn: string, onMatch: OnMatchCallback): void {
  if (recognitionListening.value) {
    stopRecognition()
    return
  }

  recognitionBlockedReason.value = ''
  const rec = ensureRecognition()
  if (!rec) {
    recognitionBlockedReason.value = '本浏览器不支持语音识别，请用「我读完了 · 下一个」手动过关。'
    recogFeedbackKind.value = 'error'
    recogFeedback.value = ''
    return
  }

  recogFeedback.value = '正在听你说…'
  recogFeedbackKind.value = 'listening'
  recognitionListening.value = true

  let matched = false

  rec.onresult = (event: Event) => {
    const speechEvent = event as SpeechRecognitionEvent & { results: SpeechRecognitionResultList }
    let transcript = ''
    for (let i = 0; i < speechEvent.results.length; i++) {
      if (speechEvent.results[i].isFinal) {
        transcript += speechEvent.results[i][0]?.transcript ?? ''
      }
    }
    if (!transcript.trim()) return

    if (matchTargetWord(transcript, targetEn)) {
      matched = true
      recogFeedback.value = '对了！'
      recogFeedbackKind.value = 'success'
      stopRecognition()
      if (SPEECH_RECOG.autoAdvanceOnMatch) {
        clearAutoAdvanceTimer()
        autoAdvanceTimer = setTimeout(() => {
          autoAdvanceTimer = null
          onMatch()
        }, SPEECH_RECOG.autoAdvanceDelayMs)
      }
    } else {
      recogFeedback.value = `听到「${transcript.trim()}」，再试一次`
      recogFeedbackKind.value = 'retry'
    }
  }

  rec.onerror = (event: Event) => {
    const errEvent = event as SpeechRecognitionErrorEvent
    if (matched) return
    if (errEvent.error === 'not-allowed' || errEvent.error === 'service-not-allowed') {
      recognitionBlockedReason.value =
        '麦克风未授权，请在浏览器地址栏允许麦克风，或使用「我读完了 · 下一个」。'
      recogFeedback.value = ''
      recogFeedbackKind.value = 'error'
    } else if (errEvent.error !== 'aborted' && errEvent.error !== 'no-speech') {
      recogFeedback.value = '没听清，请再点「开始说」或手动过关'
      recogFeedbackKind.value = 'retry'
    } else if (errEvent.error === 'no-speech') {
      recogFeedback.value = '没听到声音，再试一次'
      recogFeedbackKind.value = 'retry'
    }
    stopRecognition()
  }

  rec.onend = () => {
    recognitionListening.value = false
    clearListenTimer()
    if (!matched && recogFeedbackKind.value === 'listening') {
      recogFeedback.value = '没听清，请再试或手动过关'
      recogFeedbackKind.value = 'retry'
    }
  }

  try {
    rec.start()
    listenTimer = setTimeout(() => {
      if (recognitionListening.value) stopRecognition()
    }, SPEECH_RECOG.listenTimeoutMs)
  } catch (err) {
    console.warn('SpeechRecognition.start failed', err)
    recognitionListening.value = false
    recogFeedback.value = '无法启动麦克风，请手动过关'
    recogFeedbackKind.value = 'error'
  }
}

/** App 卸载时调用，释放 SpeechRecognition 实例 */
export function disposeWebSpeechRecognition(): void {
  stopRecognition()
  recognition = null
}
