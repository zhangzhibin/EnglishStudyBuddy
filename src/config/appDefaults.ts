import type { ChineseFontId } from './chineseFonts'
import type { EnglishFontId } from './englishFonts'

/** 领读引擎：推荐 Studio 离线预制音频包 / Kokoro / Supertonic */
export type TtsEngineMode =
  | 'studio-pack'
  | 'kokoro-unified'
  | 'supertonic-unified'
  | 'piper-legacy'
  | 'system-only'

export type AsrEngineMode = 'whisper-first' | 'web-speech-only'
export type WhisperModelKey = 'tiny' | 'base' | 'small'

export interface UserSettings {
  ttsEngine: TtsEngineMode
  /** Kokoro：仅 zf_/zm_，四拍同一说话人 */
  kokoroVoiceId: string
  /** Supertonic：F1 女声（多语同人） */
  supertonicVoice: 'F1'
  /** piper-legacy：英语 Piper 音色（中文另模型，不同人） */
  piperVoiceId: string
  piperZhVoiceId: string
  /** system-only：四拍固定同一 Web Speech voiceURI */
  webLeadVoiceUri: string
  asrEngine: AsrEngineMode
  whisperModel: WhisperModelKey
  letterGapMs: number
  /** Kokoro 第二拍：Web Audio 播放倍率（合成仍 speed=1） */
  kokoroLetterPlaybackRate: number
  /** Kokoro 第二拍：额外增益 */
  kokoroLetterGain: number
  /** Kokoro 第二拍：首尾静音垫（毫秒） */
  kokoroLetterPadMs: number
  debugMode: boolean
  /** 当前练习单元 id（课标词库 UNITS） */
  practiceUnitId: string
  /** 练习屏英文单词/字母字体 */
  englishFontId: EnglishFontId
  /** 中文释义与界面字体 */
  chineseFontId: ChineseFontId
  /** 是否开启多邻国风格提示音效 */
  soundEffectsEnabled: boolean
}

export const STORAGE_KEY = 'englishbuddy-settings-v1'

export const DEFAULT_USER_SETTINGS: UserSettings = {
  ttsEngine: 'studio-pack',
  kokoroVoiceId: 'zf_001',
  supertonicVoice: 'F1',
  piperVoiceId: 'en_US-hfc_female-medium',
  piperZhVoiceId: 'zh_CN-huayan-medium',
  webLeadVoiceUri: '',
  asrEngine: 'whisper-first',
  whisperModel: 'tiny',
  letterGapMs: 680,
  kokoroLetterPlaybackRate: 0.82,
  kokoroLetterGain: 1.1,
  kokoroLetterPadMs: 75,
  debugMode: false,
  practiceUnitId: 'greetings',
  englishFontId: 'literata',
  chineseFontId: 'noto-serif-sc',
  soundEffectsEnabled: true,
}

export const KOKORO_VOICE_OPTIONS = [
  { id: 'zf_001', label: '女声老师（默认）' },
  { id: 'zf_002', label: '女声老师 · 2（拼读更清晰）' },
  { id: 'zf_003', label: '女声老师 · 3' },
  { id: 'zm_009', label: '男声老师' },
] as const

export const PIPER_VOICE_OPTIONS = [
  { id: 'en_US-hfc_female-medium', label: '英语 · 柔和女声' },
  { id: 'en_US-libritts_r-medium', label: '英语 · LibriTTS' },
  { id: 'en_US-amy-medium', label: '英语 · Amy' },
] as const

export const PIPER_ZH_VOICE_OPTIONS = [
  { id: 'zh_CN-huayan-medium', label: '中文 · 晓燕' },
  { id: 'zh_CN-huayan-x_low', label: '中文 · 晓燕轻量' },
] as const

export const WHISPER_MODEL_OPTIONS: Record<
  WhisperModelKey,
  { hubId: string; label: string; sizeHint: string }
> = {
  tiny: {
    hubId: 'Xenova/whisper-tiny.en',
    label: 'Tiny',
    sizeHint: '约 40MB，最快',
  },
  base: {
    hubId: 'Xenova/whisper-base.en',
    label: 'Base',
    sizeHint: '约 75MB，更稳',
  },
  small: {
    hubId: 'Xenova/whisper-small.en',
    label: 'Small',
    sizeHint: '约 150MB，更准',
  },
}
