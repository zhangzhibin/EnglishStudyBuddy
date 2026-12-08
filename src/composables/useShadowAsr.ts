import { SPEECH_RECOG } from '../config/speechRecognition'
import { matchTargetWord } from '../utils/matchWord'
import { getSettingsSnapshot } from './useUserSettings'
import {
  listenWithWebSpeech,
  recognitionBlockedReason,
  recognitionListening,
  isWebSpeechRecogAvailable,
  recogFeedback,
  recogFeedbackKind,
  resetRecognitionUi,
  stopRecognition,
  disposeWebSpeechRecognition,
  type OnMatchCallback,
  type RecogFeedbackKind,
} from './useShadowRecognition'
import {
  finishWhisperRecordingEarly,
  isWhisperRecording,
  stopWhisperRecording,
  transcribeWithWhisper,
  whisperLoadProgress,
  whisperStatus,
} from './useWhisperAsr'

export {
  recognitionBlockedReason,
  recognitionListening,
  recogFeedback,
  recogFeedbackKind,
  resetRecognitionUi,
  stopRecognition,
  whisperLoadProgress,
  whisperStatus,
}
export type { RecogFeedbackKind, OnMatchCallback }

let whisperAdvanceTimer: ReturnType<typeof setTimeout> | null = null
let asrSessionId = 0

function clearWhisperAdvanceTimer(): void {
  if (whisperAdvanceTimer) {
    clearTimeout(whisperAdvanceTimer)
    whisperAdvanceTimer = null
  }
}

export function stopShadowAsr(): void {
  asrSessionId += 1
  clearWhisperAdvanceTimer()
  stopRecognition()
  stopWhisperRecording()
}

export function disposeShadowAsr(): void {
  asrSessionId += 1
  clearWhisperAdvanceTimer()
  disposeWebSpeechRecognition()
  stopWhisperRecording()
}

export function shadowRecogSupported(): boolean {
  const s = getSettingsSnapshot()
  if (s.asrEngine === 'web-speech-only') return isWebSpeechRecogAvailable()
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)
}

function advanceOnMatch(sessionId: number, onMatch: OnMatchCallback): void {
  if (SPEECH_RECOG.autoAdvanceOnMatch) {
    clearWhisperAdvanceTimer()
    whisperAdvanceTimer = setTimeout(() => {
      whisperAdvanceTimer = null
      if (sessionId === asrSessionId) onMatch()
    }, SPEECH_RECOG.autoAdvanceDelayMs)
  }
}

async function tryWhisperListen(
  sessionId: number,
  targetEn: string,
  onMatch: OnMatchCallback,
): Promise<boolean> {
  try {
    recogFeedback.value = '正在听你说… 再点可提前识别'
    recogFeedbackKind.value = 'listening'
    recognitionListening.value = true
    const text = await transcribeWithWhisper(SPEECH_RECOG.listenTimeoutMs)
    if (sessionId !== asrSessionId || text === null) {
      recognitionListening.value = false
      return true
    }
    recognitionListening.value = false
    if (!text) {
      recogFeedback.value = '没听到声音，再试一次吧'
      recogFeedbackKind.value = 'retry'
      return true
    }
    if (matchTargetWord(text, targetEn)) {
      recogFeedback.value = '太棒了！读对了！'
      recogFeedbackKind.value = 'success'
      advanceOnMatch(sessionId, onMatch)
      return true
    }
    recogFeedback.value = `听到「${text}」，再试一次`
    recogFeedbackKind.value = 'retry'
    return true
  } catch (err) {
    console.warn('Whisper 识别失败，回退 Web Speech', err)
    recognitionListening.value = false
    return false
  } finally {
    if (sessionId === asrSessionId) {
      recognitionListening.value = false
    }
  }
}

/** 跟读：优先 Whisper（可配置），失败则 Web Speech；录音中再点可提前结束识别 */
export function startShadowListen(targetEn: string, onMatch: OnMatchCallback): void {
  if (recognitionListening.value) {
    if (isWhisperRecording()) {
      recogFeedback.value = '正在识别…'
      finishWhisperRecordingEarly()
    } else {
      stopShadowAsr()
    }
    return
  }

  stopShadowAsr()
  const sessionId = asrSessionId
  recognitionBlockedReason.value = ''

  const { asrEngine } = getSettingsSnapshot()

  if (asrEngine === 'whisper-first') {
    void tryWhisperListen(sessionId, targetEn, onMatch).then((handled) => {
      if (!handled && sessionId === asrSessionId) {
        listenWithWebSpeech(targetEn, onMatch)
      }
    })
    return
  }

  if (!isWebSpeechRecogAvailable()) {
    recognitionBlockedReason.value =
      '本浏览器不支持语音识别，请用「我读完了 · 下一个」手动过关。'
    return
  }
  listenWithWebSpeech(targetEn, onMatch)
}
