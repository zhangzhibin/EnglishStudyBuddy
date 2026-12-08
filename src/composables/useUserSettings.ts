import { reactive, readonly, watch } from 'vue'
import {
  DEFAULT_USER_SETTINGS,
  STORAGE_KEY,
  type TtsEngineMode,
  type UserSettings,
} from '../config/appDefaults'
import { DEFAULT_CHINESE_FONT_ID, isValidChineseFontId } from '../config/chineseFonts'
import { DEFAULT_ENGLISH_FONT_ID, isValidEnglishFontId } from '../config/englishFonts'
import { DEFAULT_PRACTICE_UNIT_ID, isValidUnitId } from '../data/words'
import { isAndroidWebView } from '../utils/androidShell'

/** APK 未内置 Kokoro/Supertonic；首次进入默认 Piper */
function ttsEngineForPlatform(preferred: TtsEngineMode, freshInstall: boolean): TtsEngineMode {
  if (!isAndroidWebView()) return preferred
  if (freshInstall && (preferred === 'kokoro-unified' || preferred === 'supertonic-unified')) {
    return 'piper-legacy'
  }
  return preferred
}

function normalizeTtsEngine(raw: unknown): TtsEngineMode {
  if (raw === 'studio-pack') return 'studio-pack'
  if (raw === 'kokoro-unified') return 'kokoro-unified'
  if (raw === 'supertonic-unified') return 'supertonic-unified'
  if (raw === 'piper-legacy' || raw === 'piper-first') return 'piper-legacy'
  if (raw === 'system-only') return 'system-only'
  return DEFAULT_USER_SETTINGS.ttsEngine
}

function loadSettings(): UserSettings {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_USER_SETTINGS }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return {
        ...DEFAULT_USER_SETTINGS,
        ttsEngine: ttsEngineForPlatform(DEFAULT_USER_SETTINGS.ttsEngine, true),
      }
    }
    const parsed = JSON.parse(raw) as Partial<UserSettings>
    return {
      ...DEFAULT_USER_SETTINGS,
      ...parsed,
      ttsEngine: ttsEngineForPlatform(normalizeTtsEngine(parsed.ttsEngine), false),
      kokoroVoiceId: parsed.kokoroVoiceId ?? DEFAULT_USER_SETTINGS.kokoroVoiceId,
      supertonicVoice: 'F1',
      webLeadVoiceUri: parsed.webLeadVoiceUri ?? '',
      kokoroLetterPlaybackRate:
        parsed.kokoroLetterPlaybackRate ?? DEFAULT_USER_SETTINGS.kokoroLetterPlaybackRate,
      kokoroLetterGain: parsed.kokoroLetterGain ?? DEFAULT_USER_SETTINGS.kokoroLetterGain,
      kokoroLetterPadMs: parsed.kokoroLetterPadMs ?? DEFAULT_USER_SETTINGS.kokoroLetterPadMs,
      letterGapMs: parsed.letterGapMs ?? DEFAULT_USER_SETTINGS.letterGapMs,
      practiceUnitId: isValidUnitId(parsed.practiceUnitId ?? '')
        ? (parsed.practiceUnitId as string)
        : DEFAULT_PRACTICE_UNIT_ID,
      englishFontId: isValidEnglishFontId(parsed.englishFontId ?? '')
        ? (parsed.englishFontId as typeof DEFAULT_ENGLISH_FONT_ID)
        : DEFAULT_ENGLISH_FONT_ID,
      chineseFontId: isValidChineseFontId(parsed.chineseFontId ?? '')
        ? (parsed.chineseFontId as typeof DEFAULT_CHINESE_FONT_ID)
        : DEFAULT_CHINESE_FONT_ID,
      soundEffectsEnabled:
        typeof parsed.soundEffectsEnabled === 'boolean'
          ? parsed.soundEffectsEnabled
          : DEFAULT_USER_SETTINGS.soundEffectsEnabled,
    }
  } catch {
    return { ...DEFAULT_USER_SETTINGS }
  }
}

const state = reactive<UserSettings>(loadSettings())

watch(
  state,
  () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* ignore quota */
    }
  },
  { deep: true },
)

export function useUserSettings() {
  return {
    settings: readonly(state) as Readonly<UserSettings>,
    draft: state,
    resetToDefaults() {
      Object.assign(state, DEFAULT_USER_SETTINGS)
    },
  }
}

export function getSettingsSnapshot(): UserSettings {
  return { ...state }
}
