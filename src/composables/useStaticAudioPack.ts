import { ref } from 'vue'
import { playWavBlob, stopWebAudio } from '../utils/audioPlayback'

export interface StaticAudioManifest {
  version?: number
  voice: string
  letters: string[]
  words: string[]
  zh: string[]
}

export const staticAudioSummary = ref<{
  loaded: boolean
  voice: string
  letterCount: number
  wordCount: number
}>({
  loaded: false,
  voice: '',
  letterCount: 0,
  wordCount: 0,
})

let manifestPromise: Promise<void> | null = null
let manifestVersion = ''
const readyLetters = new Set<string>()
const readyWords = new Set<string>()
const readyZh = new Set<string>()
const blobCache = new Map<string, Blob>()

export function wordAudioSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/'/g, '_apos_')
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
}

function publicAudioUrl(relPath: string): string {
  const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/')
  return `${base}audio/${relPath}`
}

export function ensureStaticAudioManifest(): Promise<void> {
  if (manifestPromise) return manifestPromise
  manifestPromise = fetch(publicAudioUrl(`manifest.json?t=${Date.now()}`))
    .then(async (res) => {
      if (!res.ok) return
      const data = (await res.json()) as Partial<StaticAudioManifest>
      manifestVersion = data.version ? `?v=${data.version}` : ''
      readyLetters.clear()
      readyWords.clear()
      readyZh.clear()
      for (const ch of data.letters ?? []) readyLetters.add(ch.toLowerCase())
      for (const w of data.words ?? []) readyWords.add(w)
      for (const z of data.zh ?? []) readyZh.add(z)
      staticAudioSummary.value = {
        loaded: true,
        voice: data.voice ?? '',
        letterCount: readyLetters.size,
        wordCount: readyWords.size,
      }
    })
    .catch(() => {
      /* 音频包不存在时静默回退到实时 TTS */
    })
  return manifestPromise
}

async function fetchAudioBlob(relPath: string): Promise<Blob | null> {
  const cached = blobCache.get(relPath)
  if (cached) return cached
  try {
    const res = await fetch(publicAudioUrl(`${relPath}${manifestVersion}`))
    if (!res.ok) return null
    const blob = await res.blob()
    if (blob.size < 100) return null
    blobCache.set(relPath, blob)
    return blob
  } catch {
    return null
  }
}

export function stopStaticAudioPlayback(): void {
  stopWebAudio()
}

export async function speakStaticAudio(
  text: string,
  lang: string,
  options?: { isLetter?: boolean; wordKey?: string },
): Promise<boolean> {
  await ensureStaticAudioManifest()

  let relPath: string | null = null
  const isZh = lang.toLowerCase().startsWith('zh')

  if (options?.isLetter) {
    const key = text.trim().toLowerCase()
    if (readyLetters.has(key)) {
      relPath = `letters/${key}.mp3`
    }
  } else if (isZh) {
    const slug = options?.wordKey ? wordAudioSlug(options.wordKey) : ''
    if (slug && readyZh.has(slug)) {
      relPath = `zh/${slug}.mp3`
    }
  } else {
    const slug = wordAudioSlug(options?.wordKey ?? text)
    if (slug && readyWords.has(slug)) {
      relPath = `words/${slug}.mp3`
    }
  }

  if (!relPath) return false
  const blob = await fetchAudioBlob(relPath)
  if (!blob) return false
  return playWavBlob(blob)
}
