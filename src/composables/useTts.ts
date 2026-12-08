import { ref } from 'vue'
import { getPracticeWords } from '../data/words'
import type { TtsEngineMode } from '../config/appDefaults'
import {
  LEAD_PLAYBACK,
  alphabetSpeakText,
  leadLetterSpeakText,
  systemSafeSpeakText,
} from '../config/ttsEngine'
import { isAndroidWebView } from '../utils/androidShell'
import { runLeadSequence } from './useLeadSequence'
import { getSettingsSnapshot } from './useUserSettings'
import {
  kokoroStatus,
  resetKokoroCache,
  speakKokoro,
  stopKokoroPlayback,
  warmKokoro,
} from './useKokoroTts'
import {
  resetSupertonicCache,
  speakSupertonic,
  stopSupertonicPlayback,
  supertonicStatus,
  warmSupertonic,
} from './useSupertonicTts'
import { piperStatus, speakPiper, stopPiperPlayback, warmPiper } from './usePiperTts'
import {
  ensureStaticAudioManifest,
  speakStaticAudio,
  stopStaticAudioPlayback,
} from './useStaticAudioPack'
import { warmWhisper } from './useWhisperAsr'

const BEAT_GAP_MS = 450
const SPEAK_TIMEOUT_MS = 120000

export const LATIN_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' as const

let settingsPreviewRunId = 0

function bumpSettingsPreview(): number {
  settingsPreviewRunId += 1
  return settingsPreviewRunId
}

function settingsPreviewActive(runId: number): boolean {
  return runId === settingsPreviewRunId
}

async function delayUnlessCancelled(ms: number, runId: number): Promise<boolean> {
  const step = 50
  for (let left = ms; left > 0; left -= step) {
    if (!settingsPreviewActive(runId)) return false
    await delay(Math.min(step, left))
  }
  return settingsPreviewActive(runId)
}

/** 中断设置页「完整导读」或「26 字母」试听 */
export function cancelSettingsPreview(): void {
  bumpSettingsPreview()
  cancelSpeech()
}

const RATE_WORD = 0.86
const RATE_LETTER = 0.72
const RATE_ZH = 0.88
const PITCH = 0.96

export const speechUnlocked = ref(false)
export const lastSpeakAudible = ref(true)

export const speechSupported =
  typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

export { kokoroStatus, supertonicStatus, piperStatus }

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([promise, delay(ms).then(() => fallback)])
}

function waitForVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (!speechSupported) {
      resolve([])
      return
    }
    const synth = window.speechSynthesis
    const existing = synth.getVoices()
    if (existing.length > 0) {
      resolve(existing)
      return
    }
    const onVoices = () => {
      synth.removeEventListener('voiceschanged', onVoices)
      resolve(synth.getVoices())
    }
    synth.addEventListener('voiceschanged', onVoices)
    setTimeout(() => {
      synth.removeEventListener('voiceschanged', onVoices)
      resolve(synth.getVoices())
    }, 800)
  })
}

function normalizeLang(lang: string): string {
  return lang.replace('_', '-').toLowerCase()
}

function scoreVoice(voice: SpeechSynthesisVoice, lang: string): number {
  const name = voice.name.toLowerCase()
  const vLang = normalizeLang(voice.lang)
  const want = normalizeLang(lang)
  const prefix = want.split('-')[0]

  let score = 0
  if (vLang === want) score += 20
  else if (vLang.startsWith(prefix)) score += 10
  if (/natural|neural|premium|enhanced|online/.test(name)) score += 8
  if (/xiaoxiao|tingting|yunxi|meijia|sin-ji|zh-cn/.test(name)) score += 4
  if (voice.localService) score += 2
  if (/espeak|festival|robot/.test(name)) score -= 12
  return score
}

function pickVoice(lang: string, voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  if (voices.length === 0) return undefined
  return [...voices].sort((a, b) => scoreVoice(b, lang) - scoreVoice(a, lang))[0]
}

function resolveUnifiedWebVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const uri = getSettingsSnapshot().webLeadVoiceUri
  if (uri) {
    const found = voices.find((v) => v.voiceURI === uri)
    if (found) return found
  }
  return pickVoice('zh-CN', voices) ?? pickVoice('en-US', voices)
}

function rateFor(lang: string, text: string): number {
  if (lang.toLowerCase().startsWith('zh')) return RATE_ZH
  if (text.length === 1) return RATE_LETTER
  return RATE_WORD
}

function playbackFor(lang: string, text: string): number {
  if (lang.toLowerCase().startsWith('zh')) return LEAD_PLAYBACK.zh
  if (text.trim().length === 1) return LEAD_PLAYBACK.letter
  return LEAD_PLAYBACK.word
}

function speakWebOnce(text: string, lang: string, unifiedVoice: boolean): Promise<boolean> {
  return withTimeout(
    new Promise<boolean>((resolve) => {
      if (!speechSupported) {
        resolve(false)
        return
      }
      const synth = window.speechSynthesis
      synth.cancel()
      synth.resume()

      let started = false
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        resolve(started)
      }

      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = lang
      utterance.rate = rateFor(lang, text)
      utterance.pitch = PITCH

      void waitForVoices().then((voices) => {
        const voice = unifiedVoice ? resolveUnifiedWebVoice(voices) : pickVoice(lang, voices)
        if (voice) utterance.voice = voice
        utterance.onstart = () => {
          started = true
        }
        utterance.onend = () => finish()
        utterance.onerror = () => finish()
        synth.speak(utterance)

        const poll = window.setInterval(() => {
          if (synth.speaking || synth.pending) started = true
          if (started && !synth.speaking && !synth.pending) {
            window.clearInterval(poll)
            finish()
          }
        }, 60)

        setTimeout(() => {
          window.clearInterval(poll)
          if (!started && !synth.speaking && !synth.pending) finish()
        }, 900)
      })
    }),
    SPEAK_TIMEOUT_MS,
    false,
  )
}

async function waitForAndroidTtsReady(timeoutMs = 8000): Promise<boolean> {
  if (!window.AndroidTts?.speak) return false
  if (window.AndroidTts.isReady?.()) return true
  window.AndroidTts.warmup?.()
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (window.AndroidTts.isReady?.()) return true
    await delay(80)
  }
  return Boolean(window.AndroidTts.isReady?.())
}

function speakAndroid(text: string, lang: string): Promise<boolean> {
  return withTimeout(
    new Promise<boolean>((resolve) => {
      const prev = window.__onTtsDone
      window.__onTtsDone = (ok?: boolean) => {
        window.__onTtsDone = prev
        resolve(ok !== false)
      }
      window.AndroidTts!.speak(text, lang)
    }),
    SPEAK_TIMEOUT_MS,
    false,
  )
}

async function speakAndroidWhenReady(text: string, lang: string): Promise<boolean> {
  await waitForAndroidTtsReady()
  return speakAndroid(text, lang)
}

async function speakAfterEngineFallback(text: string, lang: string, engine: TtsEngineMode): Promise<boolean> {
  const spoken = systemSafeSpeakText(text, lang)
  if (isAndroidWebView()) {
    const ok = await speakAndroidWhenReady(spoken, lang)
    if (ok) return true
  }
  const unified = engine !== 'piper-legacy'
  if (speechSupported) return speakWebOnce(spoken, lang, unified)
  return false
}

export interface SpeakOptions {
  isLetter?: boolean
  wordKey?: string
}

async function speakWithFallback(
  text: string,
  lang: string,
  options?: SpeakOptions,
): Promise<boolean> {
  const engine = getSettingsSnapshot().ttsEngine

  if (engine === 'studio-pack') {
    const ok = await withTimeout(
      speakStaticAudio(text, lang, options),
      SPEAK_TIMEOUT_MS,
      false,
    )
    if (ok) return true
    // 音频包未收录的词条自动平滑回退（Web 用 Kokoro / Android 用系统 TTS）
    if (!isAndroidWebView()) {
      const letterMode =
        options?.isLetter || (lang.toLowerCase().startsWith('en') && text.trim().length === 1)
          ? 'letter'
          : 'default'
      const kokoroOk = await withTimeout(speakKokoro(text, lang, letterMode), SPEAK_TIMEOUT_MS, false)
      if (kokoroOk) return true
    }
    return speakAfterEngineFallback(text, lang, engine)
  }

  if (engine === 'system-only') {
    const spoken = systemSafeSpeakText(text, lang)
    if (isAndroidWebView()) {
      const ok = await speakAndroidWhenReady(spoken, lang)
      if (ok) return true
    }
    return speakWebOnce(spoken, lang, true)
  }

  if (engine === 'kokoro-unified') {
    const letterMode =
      lang.toLowerCase().startsWith('en') && text.trim().length === 1 ? 'letter' : 'default'
    const ok = await withTimeout(speakKokoro(text, lang, letterMode), SPEAK_TIMEOUT_MS, false)
    if (ok) return true
    return speakAfterEngineFallback(text, lang, engine)
  }

  if (engine === 'supertonic-unified') {
    const ok = await withTimeout(speakSupertonic(text, lang), SPEAK_TIMEOUT_MS, false)
    if (ok) return true
    return speakAfterEngineFallback(text, lang, engine)
  }

  const playback = playbackFor(lang, text)

  if (engine === 'piper-legacy') {
    const ok = await withTimeout(speakPiper(text, lang, playback), SPEAK_TIMEOUT_MS, false)
    if (ok) return true
    return speakAfterEngineFallback(text, lang, engine)
  }

  return speakAfterEngineFallback(text, lang, engine)
}

export async function warmLeadEngine(): Promise<void> {
  const engine = getSettingsSnapshot().ttsEngine
  if (engine === 'studio-pack') void ensureStaticAudioManifest()
  else if (engine === 'kokoro-unified') void warmKokoro()
  else if (engine === 'supertonic-unified') void warmSupertonic()
  else if (engine === 'piper-legacy') void warmPiper()
}

export async function unlockSpeech(): Promise<boolean> {
  const prefs = getSettingsSnapshot()

  if (isAndroidWebView()) {
    await waitForAndroidTtsReady()
    void warmLeadEngine()
    if (prefs.asrEngine === 'whisper-first') void warmWhisper()
    speechUnlocked.value = true
    return true
  }

  void warmLeadEngine()
  if (prefs.asrEngine === 'whisper-first') void warmWhisper()

  if (!speechSupported) {
    speechUnlocked.value = false
    return false
  }
  await waitForVoices()
  const synth = window.speechSynthesis
  synth.resume()
  synth.cancel()

  await withTimeout(
    new Promise<void>((resolve) => {
      const utterance = new SpeechSynthesisUtterance('\u200b')
      utterance.volume = 0
      utterance.rate = 1
      utterance.onend = () => resolve()
      utterance.onerror = () => resolve()
      synth.speak(utterance)
    }),
    400,
    undefined,
  )

  speechUnlocked.value = true
  return true
}

/** 试听四拍用的示例词：与当前所选练习单元一致 */
export function getPreviewLeadWord() {
  const words = getPracticeWords(getSettingsSnapshot().practiceUnitId)
  return words[0] ?? { en: 'hello', zh: '你好' }
}

export type PreviewLeadResult = {
  heard: boolean
  statusMessage: string
}

export async function previewLeadFullSequence(
  onBeatHint?: (hint: string) => void,
): Promise<PreviewLeadResult> {
  const runId = bumpSettingsPreview()
  cancelSpeech()
  const shouldContinue = () => settingsPreviewActive(runId)

  if (!speechUnlocked.value) {
    await unlockSpeech()
  }

  const engine = getSettingsSnapshot().ttsEngine
  if (engine === 'kokoro-unified' && kokoroStatus.value !== 'ready') {
    onBeatHint?.('正在准备 Kokoro…')
    await warmKokoro()
  } else if (engine === 'supertonic-unified' && supertonicStatus.value !== 'ready') {
    onBeatHint?.('正在加载 Supertonic（约 200MB）…')
    await warmSupertonic()
  } else if (engine === 'piper-legacy' && piperStatus.value !== 'ready') {
    onBeatHint?.('正在准备 Piper…')
    await warmPiper()
  }

  onBeatHint?.('开始四拍导读…')

  await runLeadSequence(
    getPreviewLeadWord(),
    (display) => {
      onBeatHint?.(display.hint)
    },
    shouldContinue,
  )

  return {
    heard: lastSpeakAudible.value,
    statusMessage: lastSpeakAudible.value ? '' : '部分发音可能失败，请检查音量',
  }
}

export async function speak(text: string, lang: string, options?: SpeakOptions): Promise<void> {
  const heard = await speakWithFallback(text, lang, options)
  lastSpeakAudible.value = heard
}

async function speakSingleLetter(letter: string): Promise<void> {
  const engine = getSettingsSnapshot().ttsEngine
  const text = leadLetterSpeakText(letter, engine)
  const heard = await speakWithFallback(text, 'en-US', { isLetter: true })
  lastSpeakAudible.value = heard
}

/** 按当前领读引擎试听单个字母（点击 A–Z 字母块即时试听） */
export async function previewSingleAlphabetLetter(
  letter: string,
  onHighlight?: (letter: string | null) => void,
): Promise<boolean> {
  const upper = letter.trim().toUpperCase()
  if (!/^[A-Z]$/.test(upper)) return false

  const runId = bumpSettingsPreview()
  cancelSpeech()

  if (!speechUnlocked.value) {
    await unlockSpeech()
  }
  if (!settingsPreviewActive(runId)) return false

  const engine = getSettingsSnapshot().ttsEngine
  if (engine === 'kokoro-unified' && kokoroStatus.value !== 'ready') {
    await warmKokoro()
  } else if (engine === 'supertonic-unified' && supertonicStatus.value !== 'ready') {
    await warmSupertonic()
  } else if (engine === 'piper-legacy' && piperStatus.value !== 'ready') {
    await warmPiper()
  }
  if (!settingsPreviewActive(runId)) return false

  onHighlight?.(upper)
  const text = alphabetSpeakText(upper, engine)
  const heard = await speakWithFallback(text, 'en-US', { isLetter: true })
  lastSpeakAudible.value = heard
  if (settingsPreviewActive(runId)) {
    onHighlight?.(null)
  }
  return heard
}

/** 按当前领读引擎试听 A–Z（屏上仍显示字母本身） */
export async function previewAlphabet(
  onHighlight?: (letter: string | null) => void,
): Promise<'done' | 'cancelled'> {
  const runId = bumpSettingsPreview()
  cancelSpeech()

  if (!speechUnlocked.value) {
    await unlockSpeech()
  }

  const engine = getSettingsSnapshot().ttsEngine
  if (engine === 'kokoro-unified' && kokoroStatus.value !== 'ready') {
    await warmKokoro()
  } else if (engine === 'supertonic-unified' && supertonicStatus.value !== 'ready') {
    await warmSupertonic()
  } else if (engine === 'piper-legacy' && piperStatus.value !== 'ready') {
    await warmPiper()
  }

  for (const upper of LATIN_ALPHABET.split('')) {
    if (!settingsPreviewActive(runId)) {
      onHighlight?.(null)
      return 'cancelled'
    }
    onHighlight?.(upper)
    const text = alphabetSpeakText(upper, engine)
    const heard = await speakWithFallback(text, 'en-US', { isLetter: true })
    lastSpeakAudible.value = heard
    if (!settingsPreviewActive(runId)) {
      onHighlight?.(null)
      return 'cancelled'
    }
    const ok = await delayUnlessCancelled(getSettingsSnapshot().letterGapMs, runId)
    if (!ok) {
      onHighlight?.(null)
      return 'cancelled'
    }
  }

  onHighlight?.(null)
  return 'done'
}

export async function speakLetters(
  word: string,
  onLetter?: (index: number | null) => void,
  shouldContinue?: () => boolean,
): Promise<void> {
  const cont = () => shouldContinue?.() ?? true
  const letters = word.split('')
  for (let i = 0; i < letters.length; i++) {
    if (!cont()) {
      onLetter?.(null)
      return
    }
    const ch = letters[i]
    if (!/[a-zA-Z]/.test(ch)) {
      if (ch === ' ') {
        onLetter?.(null)
        await delay(Math.min(400, Math.round(getSettingsSnapshot().letterGapMs * 0.6)))
      }
      continue
    }
    onLetter?.(i)
    await speakSingleLetter(ch)
    if (!cont()) {
      onLetter?.(null)
      return
    }
    await delay(getSettingsSnapshot().letterGapMs)
  }
  onLetter?.(null)
}

export async function pauseAfterBeat(): Promise<void> {
  await delay(BEAT_GAP_MS)
}

export function cancelSpeech(): void {
  stopStaticAudioPlayback()
  stopKokoroPlayback()
  stopSupertonicPlayback()
  stopPiperPlayback()
  if (speechSupported) {
    window.speechSynthesis.cancel()
  }
}

export function onLeadEngineChange(): void {
  resetKokoroCache()
  resetSupertonicCache()
}
