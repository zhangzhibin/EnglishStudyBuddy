import * as ort from 'onnxruntime-web'
import { ref } from 'vue'
import { loadTextToSpeech, loadVoiceStyle, writeWavFile } from '../lib/supertonic/helper'
import { supertonicOnnxDir, supertonicVoiceStyleUrl } from '../config/localModels'
import {
  SUPERONIC_SPEED,
  supertonicLangTag,
  supertonicPlainText,
} from '../config/ttsEngine'
import { onnxWasmPublicBase } from '../config/ortWasm'
import { playWavBlob, stopWebAudio } from '../utils/audioPlayback'

export type SupertonicStatus = 'idle' | 'loading' | 'ready' | 'error'

export const supertonicStatus = ref<SupertonicStatus>('idle')
export const supertonicLoadProgress = ref<number | null>(null)

const SUPER_STEPS = 8

let warmTask: Promise<boolean> | null = null
let tts: Awaited<ReturnType<typeof loadTextToSpeech>>['textToSpeech'] | null = null
let voiceStyle: Awaited<ReturnType<typeof loadVoiceStyle>> | null = null
let sampleRate = 44100

function applyOrtWasm(): void {
  if (ort.env.wasm) {
    ort.env.wasm.wasmPaths = onnxWasmPublicBase()
    if (typeof globalThis.crossOriginIsolated === 'boolean' && !globalThis.crossOriginIsolated) {
      ort.env.wasm.numThreads = 1
    }
  }
}

export function resetSupertonicCache(): void {
  warmTask = null
  tts = null
  voiceStyle = null
  supertonicStatus.value = 'idle'
  supertonicLoadProgress.value = null
}

export function stopSupertonicPlayback(): void {
  stopWebAudio()
}

export function warmSupertonic(): Promise<boolean> {
  if (supertonicStatus.value === 'ready' && tts && voiceStyle) {
    return Promise.resolve(true)
  }
  if (supertonicStatus.value === 'error' && warmTask) return Promise.resolve(false)
  if (warmTask) return warmTask

  warmTask = (async () => {
    try {
      supertonicStatus.value = 'loading'
      supertonicLoadProgress.value = 0
      applyOrtWasm()

      const sessionOptions: ort.InferenceSession.SessionOptions = {
        executionProviders: ['wasm'],
      }

      const loaded = await loadTextToSpeech(supertonicOnnxDir(), sessionOptions, null)
      supertonicLoadProgress.value = 50
      tts = loaded.textToSpeech
      sampleRate = loaded.cfgs.ae.sample_rate

      const voiceUrl = supertonicVoiceStyleUrl('F1')
      voiceStyle = await loadVoiceStyle([voiceUrl])
      supertonicLoadProgress.value = 100
      supertonicStatus.value = 'ready'
      return true
    } catch (err) {
      console.warn('Supertonic 初始化失败', err)
      tts = null
      voiceStyle = null
      supertonicStatus.value = 'error'
      return false
    }
  })()

  return warmTask
}

export function supertonicSpeedFor(lang: string, text: string): number {
  if (lang.toLowerCase().startsWith('zh')) return SUPERONIC_SPEED.zh
  if (text.trim().length === 1) return SUPERONIC_SPEED.letter
  return SUPERONIC_SPEED.word
}

export async function speakSupertonic(text: string, bcp47: string): Promise<boolean> {
  if (supertonicStatus.value === 'error') return false
  if (!tts || !voiceStyle) {
    const ok = await warmSupertonic()
    if (!ok || !tts || !voiceStyle) return false
  }

  const plain = supertonicPlainText(text, bcp47)
  if (!plain) return false

  const lang = supertonicLangTag(bcp47, plain)
  const speed = supertonicSpeedFor(bcp47, text)

  try {
    stopSupertonicPlayback()
    const { wav } = await tts.call(plain, lang, voiceStyle, SUPER_STEPS, speed)
    const buffer = writeWavFile(wav, sampleRate)
    const blob = new Blob([buffer], { type: 'audio/wav' })
    return await playWavBlob(blob)
  } catch (err) {
    console.warn('Supertonic 合成失败', err)
    return false
  }
}
