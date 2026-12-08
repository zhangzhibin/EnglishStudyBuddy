import { TtsSession, download, stored } from '@mintplex-labs/piper-tts-web'
import { ref } from 'vue'
import { piperWasmPaths, prepareOrtEnvForPiper, resetOrtEnvPrepared } from '../config/piperOrt'
import { getSettingsSnapshot } from './useUserSettings'

export type PiperStatus = 'idle' | 'loading' | 'ready' | 'error'

export const piperStatus = ref<PiperStatus>('idle')
export const piperLoadProgress = ref<number | null>(null)

let warmTask: Promise<boolean> | null = null
let warmPairKey: string | null = null
let currentAudio: HTMLAudioElement | null = null

function voicePairKey(): string {
  const s = getSettingsSnapshot()
  return `${s.piperVoiceId}|${s.piperZhVoiceId}`
}

function voiceIdForLang(lang: string): string | null {
  const l = lang.toLowerCase()
  if (l.startsWith('en')) return getSettingsSnapshot().piperVoiceId
  if (l.startsWith('zh')) return getSettingsSnapshot().piperZhVoiceId
  return null
}

function isPiperLang(lang: string): boolean {
  return voiceIdForLang(lang) !== null
}

export function resetPiperCache(): void {
  warmTask = null
  warmPairKey = null
  TtsSession._instance = null
  resetOrtEnvPrepared()
  piperStatus.value = 'idle'
  piperLoadProgress.value = null
}

async function ensureVoiceDownloaded(
  voiceId: string,
  onSliceProgress?: (pct: number) => void,
): Promise<void> {
  const cached = await stored()
  if (cached.includes(voiceId)) {
    onSliceProgress?.(100)
    return
  }
  await download(voiceId, (progress) => {
    if (progress.total > 0 && onSliceProgress) {
      onSliceProgress(Math.round((progress.loaded / progress.total) * 100))
    }
  })
  onSliceProgress?.(100)
}

/** 首次在用户手势后：下载英+中 Piper 模型到 OPFS */
export function warmPiper(): Promise<boolean> {
  const pairKey = voicePairKey()
  if (piperStatus.value === 'ready' && warmPairKey === pairKey) return Promise.resolve(true)
  if (piperStatus.value === 'error' && warmPairKey === pairKey) return Promise.resolve(false)
  if (warmTask && warmPairKey === pairKey) return warmTask

  const { piperVoiceId, piperZhVoiceId } = getSettingsSnapshot()

  warmTask = (async () => {
    try {
      warmPairKey = pairKey
      piperStatus.value = 'loading'
      piperLoadProgress.value = 0
      let enPct = 0
      let zhPct = 0
      const bump = () => {
        piperLoadProgress.value = Math.round((enPct + zhPct) / 2)
      }

      await Promise.all([
        ensureVoiceDownloaded(piperVoiceId, (p) => {
          enPct = p
          bump()
        }),
        ensureVoiceDownloaded(piperZhVoiceId, (p) => {
          zhPct = p
          bump()
        }),
      ])

      piperLoadProgress.value = 100
      piperStatus.value = 'ready'
      return true
    } catch (err) {
      console.warn('Piper 初始化失败，将使用 Web Speech', err)
      piperStatus.value = 'error'
      return false
    }
  })()

  return warmTask
}

export function stopPiperPlayback(): void {
  if (!currentAudio) return
  currentAudio.pause()
  currentAudio.removeAttribute('src')
  currentAudio.load()
  currentAudio = null
}

function playBlob(blob: Blob, playbackRate: number): Promise<boolean> {
  return new Promise((resolve) => {
    stopPiperPlayback()
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)
    currentAudio = audio
    audio.playbackRate = playbackRate
    audio.onended = () => {
      URL.revokeObjectURL(url)
      if (currentAudio === audio) currentAudio = null
      resolve(true)
    }
    audio.onerror = () => {
      URL.revokeObjectURL(url)
      if (currentAudio === audio) currentAudio = null
      resolve(false)
    }
    void audio.play().catch(() => {
      URL.revokeObjectURL(url)
      if (currentAudio === audio) currentAudio = null
      resolve(false)
    })
  })
}

async function predictWithVoice(text: string, voiceId: string): Promise<Blob> {
  if (TtsSession._instance && TtsSession._instance.voiceId !== voiceId) {
    TtsSession._instance = null
  }
  await prepareOrtEnvForPiper()
  const session = await TtsSession.create({
    voiceId,
    wasmPaths: piperWasmPaths(),
  })
  return session.predict(text)
}

/** 英/中 Piper 合成；未就绪或失败返回 false */
export async function speakPiper(text: string, lang: string, playbackRate: number): Promise<boolean> {
  const voiceId = voiceIdForLang(lang)
  if (!voiceId) return false
  if (piperStatus.value === 'error') return false

  if (piperStatus.value !== 'ready') {
    const ok = await warmPiper()
    if (!ok) return false
  }
  if (piperStatus.value !== 'ready') return false

  const trimmed = text.trim()
  if (!trimmed) return false

  try {
    const blob = await predictWithVoice(trimmed, voiceId)
    return await playBlob(blob, playbackRate)
  } catch (err) {
    console.warn('Piper 合成失败', err)
    return false
  }
}

export { isPiperLang }
