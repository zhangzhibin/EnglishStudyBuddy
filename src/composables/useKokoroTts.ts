import { KokoroTTS, env as kokoroEnv } from '@uzen/kokoro-js'
import { ref } from 'vue'
import { configureTransformersEnv } from '../config/hfEnv'
import { KOKORO_MODEL_ID, kokoroVoicesPath } from '../config/localModels'
import { KOKORO_SYNTH_SPEED, kokoroSpeakText } from '../config/ttsEngine'
import { onnxWasmPublicBase } from '../config/ortWasm'
import { playWavBlob, stopWebAudio } from '../utils/audioPlayback'
import { getSettingsSnapshot } from './useUserSettings'

export type KokoroStatus = 'idle' | 'loading' | 'ready' | 'error'

export const kokoroStatus = ref<KokoroStatus>('idle')
export const kokoroLoadProgress = ref<number | null>(null)

let warmTask: Promise<boolean> | null = null
let warmVoiceId: string | null = null
let engine: KokoroTTS | null = null

function applyOrtWasmPaths(): void {
  configureTransformersEnv()
  kokoroEnv.wasmPaths = onnxWasmPublicBase()
}

async function canUseWebGpu(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('gpu' in navigator)) return false
  try {
    const adapter = await navigator.gpu.requestAdapter()
    return Boolean(adapter)
  } catch {
    return false
  }
}

async function loadEngine(
  device: 'webgpu' | 'wasm',
  onProgress?: (pct: number) => void,
): Promise<KokoroTTS> {
  return KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
    dtype: 'fp32',
    device,
    voicePath: kokoroVoicesPath(),
    progress_callback: (p) => {
      if (p.status === 'progress' && p.total && onProgress) {
        onProgress(Math.round((p.loaded / p.total) * 100))
      }
    },
  })
}

export function resetKokoroCache(): void {
  warmTask = null
  warmVoiceId = null
  engine = null
  kokoroStatus.value = 'idle'
  kokoroLoadProgress.value = null
}

export function stopKokoroPlayback(): void {
  stopWebAudio()
}

export function warmKokoro(): Promise<boolean> {
  const voiceId = getSettingsSnapshot().kokoroVoiceId
  if (kokoroStatus.value === 'ready' && warmVoiceId === voiceId && engine) {
    return Promise.resolve(true)
  }
  if (kokoroStatus.value === 'error' && warmVoiceId === voiceId) {
    return Promise.resolve(false)
  }
  if (warmTask && warmVoiceId === voiceId) return warmTask

  warmTask = (async () => {
    try {
      if (engine && warmVoiceId !== voiceId) engine = null
      warmVoiceId = voiceId
      kokoroStatus.value = 'loading'
      kokoroLoadProgress.value = 0
      applyOrtWasmPaths()

      const useWebGpu = await canUseWebGpu()
      try {
        engine = await loadEngine(useWebGpu ? 'webgpu' : 'wasm', (pct) => {
          kokoroLoadProgress.value = pct
        })
      } catch (firstErr) {
        if (!useWebGpu) throw firstErr
        console.warn('Kokoro WebGPU 加载失败，回退 wasm', firstErr)
        engine = await loadEngine('wasm', (pct) => {
          kokoroLoadProgress.value = pct
        })
      }

      kokoroLoadProgress.value = 100
      kokoroStatus.value = 'ready'
      return true
    } catch (err) {
      console.warn('Kokoro 初始化失败，将使用 Web Speech', err)
      engine = null
      kokoroStatus.value = 'error'
      return false
    }
  })()

  return warmTask
}

export type KokoroSpeakMode = 'default' | 'letter'

function isEnglishLetterBeat(text: string, lang: string, mode: KokoroSpeakMode): boolean {
  if (mode === 'letter') return true
  if (mode !== 'default') return false
  return lang.toLowerCase().startsWith('en') && /^[a-zA-Z]$/.test(text.trim())
}

/** 同一 zf/zm 音色；合成 speed 恒为 1，播放 24kHz WAV（RawAudio.toBlob） */
export async function speakKokoro(
  text: string,
  lang: string,
  mode: KokoroSpeakMode = 'default',
): Promise<boolean> {
  if (kokoroStatus.value === 'error') return false
  if (!engine || kokoroStatus.value !== 'ready') {
    const ok = await warmKokoro()
    if (!ok || !engine) return false
  }

  const line = kokoroSpeakText(text, lang)
  if (!line.trim()) return false

  const voice = getSettingsSnapshot().kokoroVoiceId

  try {
    const raw = await engine.generate(line, {
      voice: voice as 'zf_001',
      speed: KOKORO_SYNTH_SPEED,
    })
    stopKokoroPlayback()
    const s = getSettingsSnapshot()
    const letterBeat = isEnglishLetterBeat(text, lang, mode)
    const playOpts = letterBeat
      ? {
          playbackRate: s.kokoroLetterPlaybackRate,
          gain: s.kokoroLetterGain,
          padStartMs: s.kokoroLetterPadMs,
          padEndMs: s.kokoroLetterPadMs,
          peakTarget: 0.98,
        }
      : undefined
    return await playWavBlob(raw.toBlob(), playOpts)
  } catch (err) {
    console.warn('Kokoro 合成失败', err)
    return false
  }
}
