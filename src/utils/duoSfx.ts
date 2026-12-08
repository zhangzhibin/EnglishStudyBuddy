import { getSettingsSnapshot } from '../composables/useUserSettings'

let sfxCtx: AudioContext | null = null

function getSfxContext(): AudioContext | null {
  if (typeof window === 'undefined' || !getSettingsSnapshot().soundEffectsEnabled) return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!sfxCtx || sfxCtx.state === 'closed') {
    sfxCtx = new Ctor()
  }
  if (sfxCtx.state === 'suspended') {
    void sfxCtx.resume().catch(() => {})
  }
  return sfxCtx
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.14,
): void {
  const now = ctx.currentTime + startOffset
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, now)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + duration + 0.02)
}

/** 轻快按键/字母块点击音 */
export function playTapSfx(): void {
  const ctx = getSfxContext()
  if (!ctx) return
  playTone(ctx, 520, 0, 0.06, 'triangle', 0.08)
}

/** 多邻国风格清脆过关双音（C5 -> E5 -> G5） */
export function playCorrectSfx(): void {
  const ctx = getSfxContext()
  if (!ctx) return
  playTone(ctx, 587.33, 0, 0.14, 'triangle', 0.14)
  playTone(ctx, 880, 0.09, 0.24, 'triangle', 0.15)
}

/** 温和的再试提示低音 */
export function playRetrySfx(): void {
  const ctx = getSfxContext()
  if (!ctx) return
  playTone(ctx, 290, 0, 0.12, 'sine', 0.12)
  playTone(ctx, 235, 0.1, 0.18, 'sine', 0.12)
}

/** 单元通关欢呼四音号角 */
export function playVictorySfx(): void {
  const ctx = getSfxContext()
  if (!ctx) return
  playTone(ctx, 523.25, 0, 0.13, 'triangle', 0.14)
  playTone(ctx, 659.25, 0.1, 0.13, 'triangle', 0.14)
  playTone(ctx, 783.99, 0.2, 0.15, 'triangle', 0.15)
  playTone(ctx, 1046.5, 0.31, 0.36, 'triangle', 0.16)
}
