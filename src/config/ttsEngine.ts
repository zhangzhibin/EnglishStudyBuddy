import type { TtsEngineMode } from './appDefaults'

export { KOKORO_MODEL_ID } from './localModels'

/** Kokoro generate 固定 speed: 1（见 @uzen/kokoro-js 示例）；节奏由四拍间隔控制 */
export const KOKORO_SYNTH_SPEED = 1 as const

const LATIN_WORD = /^[a-zA-Z]+$/
const SINGLE_LATIN = /^[a-zA-Z]$/
const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf]/

/** 美式字母名，供第二拍拼读（单字母 → 一词，走英文 phonemizer） */
export const EN_LETTER_NAMES: Record<string, string> = {
  A: 'ay',
  B: 'bee',
  C: 'see',
  D: 'dee',
  E: 'ee',
  F: 'eff',
  G: 'jee',
  H: 'aitch',
  I: 'eye',
  J: 'jay',
  K: 'kay',
  L: 'ell',
  M: 'em',
  N: 'en',
  O: 'oh',
  P: 'pee',
  Q: 'cue',
  R: 'ar',
  S: 'ess',
  T: 'tee',
  U: 'you',
  V: 'vee',
  W: 'double you',
  X: 'ex',
  Y: 'why',
  Z: 'zee',
}

/** 第二拍 / A–Z 试听：交给 Kokoro/Supertonic 内部转字母名；系统与 Piper 直接用美式字母名，避免中文 TTS 读「大写 X」 */
export function leadLetterSpeakText(letter: string, engine: TtsEngineMode): string {
  const trimmed = letter.trim()
  if (!SINGLE_LATIN.test(trimmed)) return trimmed
  if (
    engine === 'studio-pack' ||
    engine === 'kokoro-unified' ||
    engine === 'supertonic-unified'
  ) {
    return trimmed
  }
  return englishLetterSpokenName(trimmed)
}

/** 设置页 A–Z 试听（屏上仍为大写字母） */
export function alphabetSpeakText(letter: string, engine: TtsEngineMode): string {
  return leadLetterSpeakText(letter, engine)
}

/** 系统朗读 / Android 回退：英文单字母一律念字母名，不用大写拉丁字形 */
export function systemSafeSpeakText(text: string, lang: string): string {
  const t = text.trim()
  if (lang.toLowerCase().startsWith('en') && SINGLE_LATIN.test(t)) {
    return englishLetterSpokenName(t)
  }
  return text
}

export function englishLetterSpokenName(letter: string): string {
  const key = letter.trim().toUpperCase()
  if (key.length !== 1 || !/[A-Z]/.test(key)) return letter
  const raw = EN_LETTER_NAMES[key] ?? key
  if (raw.includes(' ')) {
    return raw.replace(/\b\w/g, (c) => c.toUpperCase())
  }
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

/**
 * zf_* 音色下纯英文会进 K()：拉丁段仍走英文 phonemizer。
 * 单字母用字母名（非 `H.`）；整词小写。
 */
export function kokoroSpeakText(text: string, lang: string): string {
  const t = text.trim()
  if (!t) return t
  if (lang.toLowerCase().startsWith('zh') || CJK_RE.test(t)) {
    return t.normalize('NFC')
  }
  if (SINGLE_LATIN.test(t)) {
    return englishLetterSpokenName(t)
  }
  if (LATIN_WORD.test(t)) {
    return t.toLowerCase()
  }
  return t
}

/** Piper 等仍用旧倍率 */
export const LEAD_PLAYBACK = {
  word: 0.9,
  letter: 0.72,
  zh: 0.88,
} as const

/** Supertonic：官方约 1.05；勿用 <1 以免拖长元音（heooo） */
export const SUPERONIC_SPEED = {
  word: 1.05,
  letter: 0.98,
  zh: 1.02,
} as const

/**
 * Supertonic 语言标签（同一 F1 说话人）
 * - 英文必须用 en（na 会把拉丁文当数字/标签念错）
 * - 中文无 zh 训练项：用 ja 处理汉字更接近（比 na 少胡读）
 */
export function supertonicLangTag(bcp47: string, text: string): string {
  const l = bcp47.toLowerCase()
  if (l.startsWith('zh') || CJK_RE.test(text)) return 'ja'
  return 'en'
}

/** 送入 Supertonic 的明文（不做多余破坏） */
export function supertonicPlainText(text: string, bcp47: string): string {
  const trimmed = text.trim()
  if (!trimmed) return trimmed
  const l = bcp47.toLowerCase()
  if (l.startsWith('en') && trimmed.length === 1) {
    return englishLetterSpokenName(trimmed)
  }
  if (l.startsWith('zh') || CJK_RE.test(trimmed)) {
    return trimmed.normalize('NFC')
  }
  return trimmed
}
