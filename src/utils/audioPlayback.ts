let audioCtx: AudioContext | null = null
let activeSource: AudioBufferSourceNode | null = null
let playSessionId = 0

function getAudioContext(): AudioContext {
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new AudioContext()
  }
  return audioCtx
}

export interface PlayWavOptions {
  /** 播放侧变速（非 TTS generate speed）；<1 更慢更易辨 */
  playbackRate?: number
  gain?: number
  padStartMs?: number
  padEndMs?: number
  peakTarget?: number
}

function normalizePeak(samples: Float32Array, target = 0.92): void {
  let peak = 0
  for (let i = 0; i < samples.length; i++) {
    peak = Math.max(peak, Math.abs(samples[i]))
  }
  if (peak < 1e-5 || peak <= target) return
  const gain = target / peak
  for (let i = 0; i < samples.length; i++) {
    samples[i] *= gain
  }
}

export function stopWebAudio(): void {
  playSessionId += 1
  if (activeSource) {
    try {
      activeSource.stop()
    } catch {
      /* already stopped */
    }
    activeSource.disconnect()
    activeSource = null
  }
}

function bufferWithPadding(
  decoded: AudioBuffer,
  padStartMs: number,
  padEndMs: number,
): AudioBuffer {
  const sr = decoded.sampleRate
  const padStart = Math.round((padStartMs / 1000) * sr)
  const padEnd = Math.round((padEndMs / 1000) * sr)
  const src = decoded.getChannelData(0)
  const ctx = getAudioContext()
  const out = ctx.createBuffer(1, src.length + padStart + padEnd, sr)
  out.getChannelData(0).set(src, padStart)
  return out
}

/** 用 Web Audio 按 WAV 头采样率播放，避免错误变速与削波 */
export function playWavBlob(blob: Blob, options: PlayWavOptions = {}): Promise<boolean> {
  stopWebAudio()
  const sessionId = playSessionId
  return new Promise((resolve) => {
    void (async () => {
      try {
        const ctx = getAudioContext()
        if (ctx.state === 'suspended') await ctx.resume()
        if (sessionId !== playSessionId) {
          resolve(false)
          return
        }
        const decoded = await ctx.decodeAudioData(await blob.arrayBuffer())
        if (sessionId !== playSessionId) {
          resolve(false)
          return
        }
        let out = bufferWithPadding(
          decoded,
          options.padStartMs ?? 0,
          options.padEndMs ?? 0,
        )
        const dst = out.getChannelData(0)
        normalizePeak(dst, options.peakTarget ?? 0.92)

        const source = ctx.createBufferSource()
        source.buffer = out
        source.playbackRate.value = options.playbackRate ?? 1

        const gainNode = ctx.createGain()
        gainNode.gain.value = options.gain ?? 1

        activeSource = source
        source.connect(gainNode)
        gainNode.connect(ctx.destination)
        source.onended = () => {
          if (activeSource === source) activeSource = null
          resolve(sessionId === playSessionId)
        }
        source.start(0)
      } catch {
        if (sessionId === playSessionId) activeSource = null
        resolve(false)
      }
    })()
  })
}

export function buildWavFromFloat32(samples: Float32Array, sampleRate: number): Blob {
  const pcm = new Float32Array(samples)
  normalizePeak(pcm)

  const numChannels = 1
  const bitsPerSample = 16
  const dataSize = pcm.length * 2
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i))
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, (sampleRate * numChannels * bitsPerSample) / 8, true)
  view.setUint16(32, (numChannels * bitsPerSample) / 8, true)
  view.setUint16(34, bitsPerSample, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)

  const int16 = new Int16Array(pcm.length)
  for (let i = 0; i < pcm.length; i++) {
    const c = Math.max(-1, Math.min(1, pcm[i]))
    int16[i] = Math.floor(c * 32767)
  }
  new Uint8Array(buffer, 44).set(new Uint8Array(int16.buffer))

  return new Blob([buffer], { type: 'audio/wav' })
}
