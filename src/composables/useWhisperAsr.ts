import { ref } from 'vue'
import { WHISPER_MODEL_OPTIONS, type WhisperModelKey } from '../config/appDefaults'
import { configureTransformersEnv } from '../config/hfEnv'
import { getSettingsSnapshot } from './useUserSettings'

export type WhisperStatus = 'idle' | 'loading' | 'ready' | 'error'

export const whisperStatus = ref<WhisperStatus>('idle')
export const whisperLoadProgress = ref<number | null>(null)

type WhisperPipe = (
  audio: Float32Array,
  options?: Record<string, unknown>,
) => Promise<unknown>

let pipelinePromise: Promise<WhisperPipe> | null = null
let loadedModelKey: WhisperModelKey | null = null

let mediaRecorder: MediaRecorder | null = null
let recordStream: MediaStream | null = null
let recordChunks: Blob[] = []
let recordStopResolver: (() => void) | null = null
let recordTimer: ReturnType<typeof setTimeout> | null = null
let recordAborted = false

export function invalidateWhisperPipeline(): void {
  pipelinePromise = null
  loadedModelKey = null
  whisperStatus.value = 'idle'
  whisperLoadProgress.value = null
}

function modelKeyFromSettings(): WhisperModelKey {
  return getSettingsSnapshot().whisperModel
}

function hubIdForKey(key: WhisperModelKey): string {
  return WHISPER_MODEL_OPTIONS[key].hubId
}

async function getWhisperPipeline(): Promise<WhisperPipe> {
  const key = modelKeyFromSettings()
  if (pipelinePromise && loadedModelKey === key) {
    return pipelinePromise
  }
  invalidateWhisperPipeline()
  loadedModelKey = key
  whisperStatus.value = 'loading'
  whisperLoadProgress.value = 0

  configureTransformersEnv()
  pipelinePromise = import('@huggingface/transformers')
    .then(({ pipeline }) =>
      pipeline('automatic-speech-recognition', hubIdForKey(key), {
        dtype: 'q8',
        progress_callback: (info: { status?: string; progress?: number }) => {
          if (info.status === 'progress' && typeof info.progress === 'number') {
            whisperLoadProgress.value = Math.min(100, Math.round(info.progress))
          }
        },
      }),
    )
    .then((pipe) => {
      whisperStatus.value = 'ready'
      whisperLoadProgress.value = 100
      return pipe as WhisperPipe
    })
    .catch((err) => {
      console.warn('Whisper 加载失败', err)
      whisperStatus.value = 'error'
      pipelinePromise = null
      loadedModelKey = null
      throw err
    })

  return pipelinePromise
}

async function blobToMono16k(blob: Blob): Promise<Float32Array> {
  const ctx = new AudioContext()
  try {
    const buffer = await blob.arrayBuffer()
    const decoded = await ctx.decodeAudioData(buffer.slice(0))
    const duration = decoded.duration
    const sampleRate = 16000
    const offline = new OfflineAudioContext(1, Math.ceil(duration * sampleRate), sampleRate)
    const source = offline.createBufferSource()
    source.buffer = decoded
    source.connect(offline.destination)
    source.start(0)
    const rendered = await offline.startRendering()
    return rendered.getChannelData(0).slice()
  } finally {
    await ctx.close()
  }
}

function clearRecordTimer(): void {
  if (recordTimer) {
    clearTimeout(recordTimer)
    recordTimer = null
  }
}

function finalizeRecorderStop(): void {
  clearRecordTimer()
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    try {
      mediaRecorder.stop()
    } catch {
      /* ignore */
    }
  } else if (recordStopResolver) {
    recordStopResolver()
    recordStopResolver = null
  }
  if (recordStream) {
    recordStream.getTracks().forEach((t) => t.stop())
    recordStream = null
  }
}

/** 提前结束录音并提交转写 */
export function finishWhisperRecordingEarly(): void {
  if (!mediaRecorder || mediaRecorder.state === 'inactive') return
  finalizeRecorderStop()
}

/** 中止当前录音并丢弃结果 */
export function stopWhisperRecording(): void {
  recordAborted = true
  finalizeRecorderStop()
}

export function isWhisperRecording(): boolean {
  return Boolean(mediaRecorder && mediaRecorder.state === 'recording')
}

async function recordOnce(maxMs: number): Promise<Blob | null> {
  stopWhisperRecording()
  recordAborted = false
  recordChunks = []
  recordStream = await navigator.mediaDevices.getUserMedia({ audio: true })
  if (recordAborted) {
    finalizeRecorderStop()
    return null
  }
  mediaRecorder = new MediaRecorder(recordStream)
  const mimeType = mediaRecorder.mimeType || 'audio/webm'
  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) recordChunks.push(e.data)
  }
  const stopped = new Promise<void>((resolve) => {
    recordStopResolver = resolve
  })
  mediaRecorder.onstop = () => {
    clearRecordTimer()
    recordStopResolver?.()
    recordStopResolver = null
  }
  mediaRecorder.start()
  recordTimer = setTimeout(() => {
    finalizeRecorderStop()
  }, maxMs)
  await stopped
  if (recordAborted || recordChunks.length === 0) return null
  return new Blob(recordChunks, { type: mimeType })
}

export async function transcribeWithWhisper(maxRecordMs = 7000): Promise<string | null> {
  const pipe = await getWhisperPipeline()
  const blob = await recordOnce(maxRecordMs)
  if (recordAborted) return null
  if (!blob) return ''
  const audio = await blobToMono16k(blob)
  if (recordAborted) return null
  const result: unknown = await pipe(audio, { language: 'english', task: 'transcribe' })
  if (recordAborted) return null
  if (typeof result === 'string') return result.trim()
  if (Array.isArray(result)) {
    const first = result[0] as { text?: string } | undefined
    if (first?.text) return String(first.text).trim()
  }
  if (result && typeof result === 'object' && 'text' in result) {
    return String((result as { text: string }).text).trim()
  }
  return ''
}

/** 预加载 Whisper（设置页或开始练习时可调用） */
export function warmWhisper(): Promise<boolean> {
  return getWhisperPipeline()
    .then(() => true)
    .catch(() => false)
}
