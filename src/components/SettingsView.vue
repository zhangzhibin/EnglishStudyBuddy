<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  ensureStaticAudioManifest,
  staticAudioSummary,
} from '../composables/useStaticAudioPack'
import {
  KOKORO_VOICE_OPTIONS,
  PIPER_VOICE_OPTIONS,
  PIPER_ZH_VOICE_OPTIONS,
  WHISPER_MODEL_OPTIONS,
  type AsrEngineMode,
  type TtsEngineMode,
  type WhisperModelKey,
} from '../config/appDefaults'
import { invalidateWhisperPipeline } from '../composables/useWhisperAsr'
import { resetPiperCache } from '../composables/usePiperTts'
import { resetKokoroCache } from '../composables/useKokoroTts'
import { resetSupertonicCache } from '../composables/useSupertonicTts'
import {
  LATIN_ALPHABET,
  getPreviewLeadWord,
  onLeadEngineChange,
  cancelSettingsPreview,
  previewAlphabet,
  previewLeadFullSequence,
  previewSingleAlphabetLetter,
} from '../composables/useTts'
import { CHINESE_FONT_OPTIONS } from '../config/chineseFonts'
import { ENGLISH_FONT_OPTIONS } from '../config/englishFonts'
import { PRACTICE_ENTRY_COUNT, UNITS } from '../data/words'
import { useUserSettings } from '../composables/useUserSettings'
import { resetLearningProgress, useLearningProgress } from '../composables/useLearningProgress'
import { playCorrectSfx, playTapSfx } from '../utils/duoSfx'

const { draft } = useUserSettings()
const { progress, masteredWordCount } = useLearningProgress()

const previewBusy = ref(false)
const previewStatus = ref('')
const alphabetBusy = ref(false)
const alphabetHighlight = ref<string | null>(null)
const alphabetChars = [...LATIN_ALPHABET] as string[]
const confirmResetOpen = ref(false)

const anyPreviewBusy = computed(() => previewBusy.value || alphabetBusy.value)

const previewButtonLabel = computed(() => {
  const w = getPreviewLeadWord()
  if (previewBusy.value) return '导读播放中…'
  return `试听完整导读（${w.en} → ${w.zh}）`
})

const engineNote = computed(() => {
  switch (draft.ttsEngine) {
    case 'studio-pack': {
      const s = staticAudioSummary.value
      if (s.loaded && (s.letterCount > 0 || s.wordCount > 0)) {
        return `已加载高清离线语音包（${s.voice || 'AvaMultilingual'}）：${s.letterCount} 个字母 + ${s.wordCount} 个预制词条，毫秒级秒播；未预制词条自动回退 Kokoro。`
      }
      return '优先播放 public/audio 下的预制高清双语音频包，未收录词条自动回退。'
    }
    case 'kokoro-unified':
      return '推荐：Kokoro 单一 zf/zm 音色；合成 speed=1、fp32；英文在混合音素器内走英文路径。'
    case 'supertonic-unified':
      return 'Supertonic F1：英文用 en 标签，汉字用 ja 标签（同人）；勿用 na 读英文。'
    case 'piper-legacy':
      return '不推荐：英语与中文为两套 Piper 模型，音色不同人。'
    default:
      return '四拍尽量使用同一个系统朗读声（自动择优）。'
  }
})

function resetCachesForEngine() {
  onLeadEngineChange()
  resetKokoroCache()
  resetSupertonicCache()
  resetPiperCache()
}

function onTtsChange(mode: TtsEngineMode) {
  playTapSfx()
  draft.ttsEngine = mode
  resetCachesForEngine()
}

function onKokoroVoiceChange() {
  resetKokoroCache()
}

function onPiperVoiceChange() {
  resetPiperCache()
}

function onAsrChange(mode: AsrEngineMode) {
  playTapSfx()
  draft.asrEngine = mode
}

function onWhisperModelChange(key: WhisperModelKey) {
  playTapSfx()
  draft.whisperModel = key
  invalidateWhisperPipeline()
}

function toggleSoundEffects(enabled: boolean) {
  draft.soundEffectsEnabled = enabled
  if (enabled) playCorrectSfx()
}

function onStopAlphabet() {
  cancelSettingsPreview()
  alphabetBusy.value = false
  alphabetHighlight.value = null
  previewStatus.value = '已停止字母试听'
}

function onStopFullLead() {
  cancelSettingsPreview()
  previewBusy.value = false
  previewStatus.value = '已停止导读'
}

async function onPreviewSingleLetter(letter: string) {
  cancelSettingsPreview()
  previewBusy.value = false
  alphabetBusy.value = false
  alphabetHighlight.value = letter
  previewStatus.value = `试听字母 ${letter}`
  try {
    const heard = await previewSingleAlphabetLetter(letter, (active) => {
      alphabetHighlight.value = active
    })
    if (alphabetHighlight.value === null) {
      previewStatus.value = heard ? `字母 ${letter} 试听完成（可点其他字母）` : '没听到声音，请检查音量'
    }
  } catch {
    alphabetHighlight.value = null
  }
}

async function onPreviewAlphabet() {
  if (alphabetBusy.value) return
  cancelSettingsPreview()
  previewBusy.value = false
  alphabetBusy.value = true
  previewStatus.value = '试听 A–Z…'
  try {
    const result = await previewAlphabet((letter) => {
      alphabetHighlight.value = letter
      if (letter) previewStatus.value = `试听字母 ${letter}`
    })
    if (result === 'done') {
      previewStatus.value = '26 个字母试听完成'
    } else if (result === 'cancelled') {
      previewStatus.value = '已停止字母试听'
    }
  } finally {
    alphabetBusy.value = false
    alphabetHighlight.value = null
  }
}

async function onPreviewFullLead() {
  if (previewBusy.value) return
  cancelSettingsPreview()
  alphabetBusy.value = false
  alphabetHighlight.value = null
  previewBusy.value = true
  previewStatus.value = '准备四拍导读…'
  try {
    const { heard, statusMessage } = await previewLeadFullSequence((hint) => {
      previewStatus.value = hint
    })
    if (statusMessage) {
      previewStatus.value = statusMessage
    } else {
      previewStatus.value = heard ? '四拍导读完成，可再点' : '没听到声音，请检查音量'
    }
  } finally {
    previewBusy.value = false
  }
}

function doResetProgress() {
  resetLearningProgress()
  confirmResetOpen.value = false
}

onMounted(() => {
  void ensureStaticAudioManifest()
})

onUnmounted(() => {
  if (anyPreviewBusy.value) {
    cancelSettingsPreview()
  }
})
</script>

<template>
  <div class="settings-page">
    <header class="settings-page-head">
      <h1 class="wordbank-title">学习设置与声音调试</h1>
      <p class="wordbank-sub">设置会自动保存在本地，随时可调整</p>
    </header>

    <!-- 音效与互动 -->
    <section class="setting-block">
      <h3 class="setting-label">🔔 过关激励音效</h3>
      <p class="setting-note">开启后在读对单词、点选字母块和单元通关时播放清脆提示音</p>
      <div class="setting-options">
        <button
          type="button"
          class="option-btn option-btn--half"
          :class="{ active: draft.soundEffectsEnabled }"
          :disabled="anyPreviewBusy"
          @click="toggleSoundEffects(true)"
        >
          <span>开启音效</span>
          <span v-if="draft.soundEffectsEnabled" class="option-check">✓</span>
        </button>
        <button
          type="button"
          class="option-btn option-btn--half"
          :class="{ active: !draft.soundEffectsEnabled }"
          :disabled="anyPreviewBusy"
          @click="toggleSoundEffects(false)"
        >
          <span>静音</span>
          <span v-if="!draft.soundEffectsEnabled" class="option-check">✓</span>
        </button>
      </div>
    </section>

    <!-- 领读引擎 -->
    <section class="setting-block">
      <h3 class="setting-label">🔊 领读声音引擎</h3>
      <div class="setting-options column">
        <button
          type="button"
          class="option-btn"
          :class="{ active: draft.ttsEngine === 'studio-pack' }"
          :disabled="anyPreviewBusy"
          @click="onTtsChange('studio-pack')"
        >
          <span>高清预制语音包（推荐试听）</span>
          <span v-if="draft.ttsEngine === 'studio-pack'" class="option-check">✓</span>
        </button>
        <button
          type="button"
          class="option-btn"
          :class="{ active: draft.ttsEngine === 'kokoro-unified' }"
          :disabled="anyPreviewBusy"
          @click="onTtsChange('kokoro-unified')"
        >
          <span>Kokoro 同人（本地模型）</span>
          <span v-if="draft.ttsEngine === 'kokoro-unified'" class="option-check">✓</span>
        </button>
        <button
          type="button"
          class="option-btn"
          :class="{ active: draft.ttsEngine === 'supertonic-unified' }"
          :disabled="anyPreviewBusy"
          @click="onTtsChange('supertonic-unified')"
        >
          <span>Supertonic 同人</span>
          <span v-if="draft.ttsEngine === 'supertonic-unified'" class="option-check">✓</span>
        </button>
        <button
          type="button"
          class="option-btn"
          :class="{ active: draft.ttsEngine === 'piper-legacy' }"
          :disabled="anyPreviewBusy"
          @click="onTtsChange('piper-legacy')"
        >
          <span>Piper 分语（旧）</span>
          <span v-if="draft.ttsEngine === 'piper-legacy'" class="option-check">✓</span>
        </button>
        <button
          type="button"
          class="option-btn"
          :class="{ active: draft.ttsEngine === 'system-only' }"
          :disabled="anyPreviewBusy"
          @click="onTtsChange('system-only')"
        >
          <span>系统朗读</span>
          <span v-if="draft.ttsEngine === 'system-only'" class="option-check">✓</span>
        </button>
      </div>
      <p class="setting-note setting-note--mt">{{ engineNote }}</p>

      <label v-if="draft.ttsEngine === 'kokoro-unified'" class="field">
        <span class="field-name">领读老师音色</span>
        <select
          v-model="draft.kokoroVoiceId"
          class="field-select"
          :disabled="anyPreviewBusy"
          @change="onKokoroVoiceChange"
        >
          <option v-for="v in KOKORO_VOICE_OPTIONS" :key="v.id" :value="v.id">
            {{ v.label }}
          </option>
        </select>
      </label>

      <template v-if="draft.ttsEngine === 'supertonic-unified'">
        <p class="setting-note">固定 F1 柔和女声；英/中均由此声线合成。</p>
      </template>

      <template v-if="draft.ttsEngine === 'piper-legacy'">
        <label class="field">
          <span class="field-name">英语 Piper</span>
          <select
            v-model="draft.piperVoiceId"
            class="field-select"
            :disabled="anyPreviewBusy"
            @change="onPiperVoiceChange"
          >
            <option v-for="v in PIPER_VOICE_OPTIONS" :key="v.id" :value="v.id">
              {{ v.label }}
            </option>
          </select>
        </label>
        <label class="field">
          <span class="field-name">中文 Piper（另一说话人）</span>
          <select
            v-model="draft.piperZhVoiceId"
            class="field-select"
            :disabled="anyPreviewBusy"
            @change="onPiperVoiceChange"
          >
            <option v-for="v in PIPER_ZH_VOICE_OPTIONS" :key="v.id" :value="v.id">
              {{ v.label }}
            </option>
          </select>
        </label>
      </template>

      <p class="setting-sublabel">点击任意字母单听，或点下方按钮连读 A–Z</p>
      <div class="alphabet-strip" role="group" aria-label="A 到 Z 单字母试听">
        <button
          v-for="ch in alphabetChars"
          :key="ch"
          type="button"
          class="alphabet-char"
          :class="{ 'alphabet-char--active': alphabetHighlight === ch }"
          :aria-label="`试听字母 ${ch}`"
          @click="onPreviewSingleLetter(ch)"
        >
          {{ ch }}
        </button>
      </div>

      <div class="alphabet-actions">
        <button
          type="button"
          class="btn duo-btn duo-btn--green btn-preview-flex"
          :disabled="previewBusy"
          @click="onPreviewFullLead"
        >
          {{ previewButtonLabel }}
        </button>
        <button
          v-if="previewBusy"
          type="button"
          class="btn duo-btn duo-btn--red btn-stop-inline"
          @click="onStopFullLead"
        >
          停止
        </button>
        <button
          type="button"
          class="btn duo-btn duo-btn--blue btn-preview-flex"
          :disabled="alphabetBusy"
          @click="onPreviewAlphabet"
        >
          {{ alphabetBusy ? '试听 A–Z 中…' : '试听 26 个字母' }}
        </button>
        <button
          v-if="alphabetBusy"
          type="button"
          class="btn duo-btn duo-btn--red btn-stop-inline"
          @click="onStopAlphabet"
        >
          停止
        </button>
      </div>
      <p v-if="previewStatus" class="preview-status" role="status">{{ previewStatus }}</p>
    </section>

    <!-- 跟读识别 -->
    <section class="setting-block">
      <h3 class="setting-label">🎙️ 跟读语音验收</h3>
      <div class="setting-options">
        <button
          type="button"
          class="option-btn option-btn--half"
          :class="{ active: draft.asrEngine === 'whisper-first' }"
          :disabled="anyPreviewBusy"
          @click="onAsrChange('whisper-first')"
        >
          <span>Whisper（本地）</span>
          <span v-if="draft.asrEngine === 'whisper-first'" class="option-check">✓</span>
        </button>
        <button
          type="button"
          class="option-btn option-btn--half"
          :class="{ active: draft.asrEngine === 'web-speech-only' }"
          :disabled="anyPreviewBusy"
          @click="onAsrChange('web-speech-only')"
        >
          <span>浏览器听写</span>
          <span v-if="draft.asrEngine === 'web-speech-only'" class="option-check">✓</span>
        </button>
      </div>
      <div v-if="draft.asrEngine === 'whisper-first'" class="setting-options column">
        <button
          v-for="(meta, key) in WHISPER_MODEL_OPTIONS"
          :key="key"
          type="button"
          class="option-btn"
          :class="{ active: draft.whisperModel === key }"
          :disabled="anyPreviewBusy"
          @click="onWhisperModelChange(key as WhisperModelKey)"
        >
          <span>{{ meta.label }} · {{ meta.sizeHint }}</span>
          <span v-if="draft.whisperModel === key" class="option-check">✓</span>
        </button>
      </div>
    </section>

    <!-- 印刷体字体 -->
    <section class="setting-block">
      <h3 class="setting-label">🔤 教材印刷体字体</h3>
      <p class="setting-note">保持课本规范印刷体（非手写体），保护孩子字形认知</p>
      <label class="field">
        <span class="field-name">英文字体</span>
        <select v-model="draft.englishFontId" class="field-select" :disabled="anyPreviewBusy">
          <option v-for="f in ENGLISH_FONT_OPTIONS" :key="f.id" :value="f.id">
            {{ f.label }}
          </option>
        </select>
      </label>
      <label class="field">
        <span class="field-name">中文字体</span>
        <select v-model="draft.chineseFontId" class="field-select" :disabled="anyPreviewBusy">
          <option v-for="f in CHINESE_FONT_OPTIONS" :key="f.id" :value="f.id">
            {{ f.label }}
          </option>
        </select>
      </label>
    </section>

    <!-- 节奏微调 -->
    <section class="setting-block">
      <h3 class="setting-label">⏱️ 拼读节奏与微调</h3>
      <p class="setting-note">第二拍每个字母之间的停顿（毫秒）</p>
      <input
        v-model.number="draft.letterGapMs"
        class="field-range"
        type="range"
        min="350"
        max="1200"
        step="10"
        :disabled="anyPreviewBusy"
      />
      <p class="range-value">{{ draft.letterGapMs }} ms</p>

      <template v-if="draft.ttsEngine === 'kokoro-unified'">
        <hr class="setting-divider" />
        <p class="setting-note">
          Kokoro 字母拍（仅第 2 拍，合成仍 speed=1；下列项只影响播放）
        </p>
        <p class="setting-sublabel">播放稍慢（倍率 {{ draft.kokoroLetterPlaybackRate.toFixed(2) }}）</p>
        <input
          v-model.number="draft.kokoroLetterPlaybackRate"
          class="field-range"
          type="range"
          min="0.65"
          max="1"
          step="0.01"
          :disabled="anyPreviewBusy"
        />
        <p class="setting-sublabel">音量增益（{{ draft.kokoroLetterGain.toFixed(2) }}）</p>
        <input
          v-model.number="draft.kokoroLetterGain"
          class="field-range"
          type="range"
          min="1"
          max="1.25"
          step="0.01"
          :disabled="anyPreviewBusy"
        />
        <p class="setting-sublabel">首尾静音垫（{{ draft.kokoroLetterPadMs }} ms）</p>
        <input
          v-model.number="draft.kokoroLetterPadMs"
          class="field-range"
          type="range"
          min="0"
          max="150"
          step="5"
          :disabled="anyPreviewBusy"
        />
      </template>
    </section>

    <!-- 家长工具与学习数据 -->
    <section class="setting-block">
      <h3 class="setting-label">🛠️ 家长调试与进度管理</h3>
      <p class="setting-note">开启调试后会在领读气泡显示详细拍次信息</p>
      <div class="setting-options">
        <button
          type="button"
          class="option-btn option-btn--half"
          :class="{ active: !draft.debugMode }"
          :disabled="anyPreviewBusy"
          @click="draft.debugMode = false"
        >
          <span>关闭（给孩子练）</span>
          <span v-if="!draft.debugMode" class="option-check">✓</span>
        </button>
        <button
          type="button"
          class="option-btn option-btn--half"
          :class="{ active: draft.debugMode }"
          :disabled="anyPreviewBusy"
          @click="draft.debugMode = true"
        >
          <span>开启调试</span>
          <span v-if="draft.debugMode" class="option-check">✓</span>
        </button>
      </div>

      <hr class="setting-divider" />
      <p class="setting-note">
        当前累计：{{ progress.xp }} XP · 已通关 {{ progress.completedUnitIds.length }}/{{ UNITS.length }} 单元 · 已掌握 {{ masteredWordCount }}/{{ PRACTICE_ENTRY_COUNT }} 词
      </p>
      <div v-if="!confirmResetOpen" class="setting-options">
        <button
          type="button"
          class="btn duo-btn duo-btn--outline btn-compact"
          @click="confirmResetOpen = true"
        >
          重置学习记录
        </button>
      </div>
      <div v-else class="setting-reset-confirm">
        <p class="setting-note setting-note--danger">确定清空所有 XP、连续天数和单元通关记录吗？</p>
        <div class="setting-options">
          <button type="button" class="btn duo-btn duo-btn--red btn-compact" @click="doResetProgress">
            确认清空
          </button>
          <button
            type="button"
            class="btn duo-btn duo-btn--outline btn-compact"
            @click="confirmResetOpen = false"
          >
            取消
          </button>
        </div>
      </div>
    </section>

    <p class="settings-foot">
      Android 安装包未内置 Kokoro/Supertonic；选 Piper 需联网首次下载，系统朗读走本机 TTS 原生桥。
    </p>
  </div>
</template>
