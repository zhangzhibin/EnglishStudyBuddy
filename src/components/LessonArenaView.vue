<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { UNITS, getUnitById, type UnitWord } from '../data/words'
import { useLeadSession } from '../composables/useLeadSession'
import {
  recognitionBlockedReason,
  recognitionListening,
  recogFeedback,
  recogFeedbackKind,
  resetRecognitionUi,
  shadowRecogSupported,
  startShadowListen,
  stopShadowAsr,
} from '../composables/useShadowAsr'
import {
  cancelSpeech,
  kokoroStatus,
  lastSpeakAudible,
  piperStatus,
  speak,
  speechSupported,
  supertonicStatus,
  unlockSpeech,
} from '../composables/useTts'
import { kokoroLoadProgress } from '../composables/useKokoroTts'
import { piperLoadProgress } from '../composables/usePiperTts'
import { supertonicLoadProgress } from '../composables/useSupertonicTts'
import { whisperLoadProgress, whisperStatus } from '../composables/useWhisperAsr'
import { getSettingsSnapshot, useUserSettings } from '../composables/useUserSettings'
import {
  recordUnitLessonCompleted,
  recordWordMastered,
  useLearningProgress,
} from '../composables/useLearningProgress'
import { playCorrectSfx, playRetrySfx, playTapSfx, playVictorySfx } from '../utils/duoSfx'
import BuddyMascot, { type MascotMood } from './BuddyMascot.vue'
import TextbookWordCard from './TextbookWordCard.vue'

const props = defineProps<{
  unitId: string
}>()

const emit = defineEmits<{
  exit: []
  startQuiz: [unitId: string]
  nextUnit: [unitId: string]
}>()

type LessonPhase = 'lead' | 'shadow' | 'done'

const BEATS = [
  { n: 1, label: '听词' },
  { n: 2, label: '拼读' },
  { n: 3, label: '再听' },
  { n: 4, label: '释义' },
] as const

const { draft: userSettings } = useUserSettings()
const { progress } = useLearningProgress()
const { leading, leadDisplay, play: playLeadSession, abort: abortLead } = useLeadSession()

const unit = computed(() => getUnitById(props.unitId) ?? UNITS[0]!)
const words = computed<UnitWord[]>(() => unit.value.words)
const nextUnit = computed(() => {
  const idx = UNITS.findIndex((u) => u.id === unit.value.id)
  if (idx < 0 || idx >= UNITS.length - 1) return null
  return UNITS[idx + 1]
})

const wordIndex = ref(0)
const phase = ref<LessonPhase>('lead')
const sessionXp = ref(0)
const voiceCombo = ref(0)
const quickSpeaking = ref(false)

const currentWord = computed(() => words.value[wordIndex.value] ?? words.value[0]!)
const wordCount = computed(() => words.value.length)
const progressLabel = computed(() => `${Math.min(wordIndex.value + 1, wordCount.value)}/${wordCount.value}`)

const progressPercent = computed(() => {
  if (phase.value === 'done') return 100
  if (wordCount.value === 0) return 0
  const base = wordIndex.value
  const partial = phase.value === 'shadow' ? 0.65 : 0.25
  return Math.min(98, Math.max(6, Math.round(((base + partial) / wordCount.value) * 100)))
})

const hasAndroidTts = typeof window !== 'undefined' && Boolean(window.AndroidTts)

const audioHint = computed(() => {
  if (phase.value === 'shadow' && recognitionBlockedReason.value) {
    return recognitionBlockedReason.value
  }
  if (!speechSupported && !hasAndroidTts) {
    return '当前浏览器不支持朗读，请使用 Chrome、Edge 或 Safari 打开。'
  }
  const tts = getSettingsSnapshot().ttsEngine
  if (tts === 'kokoro-unified' && kokoroStatus.value === 'loading' && kokoroLoadProgress.value !== null) {
    return `正在加载 Kokoro 领读声音（${kokoroLoadProgress.value}%）…`
  }
  if (
    tts === 'supertonic-unified' &&
    supertonicStatus.value === 'loading' &&
    supertonicLoadProgress.value !== null
  ) {
    return `正在加载 Supertonic 领读声音（${supertonicLoadProgress.value}%）…`
  }
  if (tts === 'piper-legacy' && piperStatus.value === 'loading' && piperLoadProgress.value !== null) {
    return `正在下载 Piper 模型（${piperLoadProgress.value}%）…`
  }
  if (phase.value === 'shadow' && whisperStatus.value === 'loading' && whisperLoadProgress.value !== null) {
    return `Whisper 语音模型加载中（${whisperLoadProgress.value}%）… 也可直接点「我读完了」。`
  }
  if (!lastSpeakAudible.value) {
    return '没听到声音？请检查设备音量，或再点喇叭图标试试。'
  }
  return ''
})

const mascotMood = computed<MascotMood>(() => {
  if (phase.value === 'done') return 'done'
  if (phase.value === 'lead') return 'lead'
  if (recognitionListening.value) return 'listening'
  if (recogFeedbackKind.value === 'success') return 'success'
  if (recogFeedbackKind.value === 'retry' || recogFeedbackKind.value === 'error') return 'retry'
  return 'shadow'
})

const mascotSpeech = computed(() => {
  if (phase.value === 'lead') {
    const beat = leadDisplay.value?.beat
    if (beat === 1) return '仔细听老师读一遍单词~'
    if (beat === 2) return '跟着发光字母块一起拼读！'
    if (beat === 3) return '再听一遍完整发音，记住它！'
    if (beat === 4) return '记住这个中文意思哦~'
    return '准备好啦，正在开启领读…'
  }
  if (phase.value === 'shadow') {
    if (recognitionListening.value) return '我竖起耳朵啦，大声读出来！'
    if (recogFeedbackKind.value === 'success') {
      return voiceCombo.value >= 2 ? `哇！连续读对 ${voiceCombo.value} 个，太厉害啦！` : '读得真标准！给你点赞！'
    }
    if (recogFeedbackKind.value === 'retry') return '差一点点，加油再读一次！'
    if (shadowRecogSupported()) {
      const asr = getSettingsSnapshot().asrEngine === 'whisper-first' ? 'Whisper' : '听写'
      return `轮到你啦！点蓝色麦克风跟读（${asr}），或大声读完直接过关`
    }
    return '轮到你啦！大声跟读一遍这个单词吧'
  }
  return ''
})

const showFeedbackDrawer = computed(
  () =>
    phase.value === 'shadow' &&
    (recogFeedbackKind.value === 'success' || recogFeedbackKind.value === 'retry'),
)

watch(recogFeedbackKind, (kind) => {
  if (phase.value !== 'shadow') return
  if (kind === 'success') {
    voiceCombo.value += 1
    playCorrectSfx()
  } else if (kind === 'retry') {
    voiceCombo.value = 0
    playRetrySfx()
  }
})

watch(
  () => phase.value,
  (p) => {
    if (p === 'shadow') {
      resetRecognitionUi()
      if (!shadowRecogSupported()) {
        recognitionBlockedReason.value =
          '本浏览器不支持语音识别，大声读完后点「我读完了 · 下一个」过关。'
      }
    } else {
      stopShadowAsr()
    }
  },
)

watch(
  () => props.unitId,
  () => {
    resetAndStart()
  },
)

async function startCurrentWordLead() {
  stopShadowAsr()
  phase.value = 'lead'
  const ok = await playLeadSession(currentWord.value, {
    unlock: true,
    onFinished: () => {
      phase.value = 'shadow'
    },
  })
  if (!ok && phase.value === 'lead' && !leading.value) {
    // 若被主动跳过或退出，不强行覆盖状态
  }
}

function skipToShadow() {
  playTapSfx()
  abortLead()
  phase.value = 'shadow'
}

async function replayFullLead() {
  playTapSfx()
  await startCurrentWordLead()
}

async function quickSpeakCurrentWord() {
  if (quickSpeaking.value || leading.value) return
  playTapSfx()
  stopShadowAsr()
  quickSpeaking.value = true
  try {
    await unlockSpeech()
    await speak(currentWord.value.en, 'en-US')
  } finally {
    quickSpeaking.value = false
  }
}

function advanceWord(fromVoiceMatch = false) {
  abortLead()
  stopShadowAsr()
  const earned = fromVoiceMatch ? 15 : 10
  recordWordMastered(currentWord.value.en, earned)
  sessionXp.value += earned

  if (!fromVoiceMatch) {
    playCorrectSfx()
  }

  if (wordIndex.value >= wordCount.value - 1) {
    recordUnitLessonCompleted(unit.value.id, 30)
    sessionXp.value += 30
    phase.value = 'done'
    playVictorySfx()
    return
  }

  wordIndex.value += 1
  void startCurrentWordLead()
}

function onStartSpeak() {
  playTapSfx()
  startShadowListen(currentWord.value.en, () => advanceWord(true))
}

function resetAndStart() {
  abortLead()
  stopShadowAsr()
  wordIndex.value = 0
  sessionXp.value = 0
  voiceCombo.value = 0
  resetRecognitionUi()
  void startCurrentWordLead()
}

function handleExit() {
  playTapSfx()
  abortLead()
  stopShadowAsr()
  cancelSpeech()
  emit('exit')
}

onMounted(() => {
  void startCurrentWordLead()
})

onUnmounted(() => {
  abortLead()
  stopShadowAsr()
  cancelSpeech()
})
</script>

<template>
  <div class="arena-root">
    <!-- 顶部多邻国课室进度栏 -->
    <header class="arena-topbar">
      <button
        type="button"
        class="arena-close-btn"
        aria-label="退出本次练习"
        title="返回学习地图"
        @click="handleExit"
      >
        <svg viewBox="0 0 24 24" class="icon-md" aria-hidden="true">
          <path
            fill="currentColor"
            d="M18.3 5.71a1 1 0 0 0-1.41 0L12 10.59 7.11 5.7A1 1 0 1 0 5.7 7.11L10.59 12 5.7 16.89a1 1 0 1 0 1.41 1.41L12 13.41l4.89 4.89a1 1 0 0 0 1.41-1.41L13.41 12l4.89-4.89a1 1 0 0 0 0-1.4z"
          />
        </svg>
      </button>

      <div class="duo-progress-wrap" :aria-label="`当前进度 ${progressLabel}`">
        <div class="duo-progress-track">
          <div class="duo-progress-fill" :style="{ width: `${progressPercent}%` }">
            <span class="duo-progress-shine" aria-hidden="true" />
          </div>
        </div>
        <span class="duo-progress-count">{{ phase === 'done' ? `${wordCount}/${wordCount}` : progressLabel }}</span>
      </div>

      <span v-if="voiceCombo >= 2 && phase !== 'done'" class="duo-stat-chip duo-stat-chip--flame">
        🔥 {{ voiceCombo }}
      </span>
      <span v-else class="duo-stat-chip duo-stat-chip--blue">
        ⚡ +{{ sessionXp }}
      </span>
    </header>

    <div v-if="audioHint" class="duo-alert-banner" role="status">
      <span class="duo-alert-dot" aria-hidden="true" />
      <span>{{ audioHint }}</span>
    </div>

    <main class="arena-main" :class="{ 'arena-main--done': phase === 'done' }">
      <!-- 通关庆祝界面 -->
      <section v-if="phase === 'done'" class="duo-done-stage" aria-live="polite">
        <div class="duo-done-hero">
          <span class="duo-confetti duo-confetti--1" aria-hidden="true">✦</span>
          <span class="duo-confetti duo-confetti--2" aria-hidden="true">★</span>
          <span class="duo-confetti duo-confetti--3" aria-hidden="true">●</span>
          <BuddyMascot mood="done" :size="120" />
        </div>

        <h2 class="done-title">太棒了！跟读课通关！</h2>
        <p class="done-sub">
          第 {{ unit.order }} 单元「{{ unit.title }}」全部 {{ wordCount }} 个单词都练完啦！
        </p>

        <div class="duo-reward-grid">
          <div class="duo-reward-card duo-reward-card--gold">
            <span class="duo-reward-label">获得经验</span>
            <strong class="duo-reward-value">+{{ sessionXp }} XP</strong>
          </div>
          <div class="duo-reward-card duo-reward-card--green">
            <span class="duo-reward-label">本课单词</span>
            <strong class="duo-reward-value">{{ wordCount }} 词</strong>
          </div>
          <div class="duo-reward-card duo-reward-card--blue">
            <span class="duo-reward-label">连续学习</span>
            <strong class="duo-reward-value">🔥 {{ progress.streakDays }} 天</strong>
          </div>
        </div>
      </section>

      <!-- 领读与跟读主舞台 -->
      <template v-else>
        <div class="duo-coach-row" role="status">
          <BuddyMascot :mood="mascotMood" :size="68" />
          <div class="duo-speech-bubble" :class="`duo-speech-bubble--${phase}`">
            <div class="duo-bubble-meta">
              <span class="duo-phase-badge" :class="`duo-phase-badge--${phase}`">
                {{ phase === 'lead' ? '领读四拍' : '开口跟读' }}
              </span>
              <span class="duo-unit-crumb">第 {{ unit.order }} 单元 · {{ unit.title }}</span>
            </div>
            <p class="duo-bubble-text">{{ mascotSpeech }}</p>
            <p v-if="phase === 'lead' && userSettings.debugMode && leadDisplay" class="duo-debug-line">
              调试：{{ leadDisplay.hint }}
            </p>
          </div>
        </div>

        <!-- 领读四拍进度胶囊 -->
        <div class="beat-stepper-slot">
          <div v-if="phase === 'lead'" class="beat-stepper" aria-hidden="true">
            <div
              v-for="b in BEATS"
              :key="b.n"
              class="beat-pill"
              :class="{
                'beat-pill--active': leadDisplay?.beat === b.n,
                'beat-pill--done': (leadDisplay?.beat ?? 0) > b.n,
              }"
            >
              <span class="beat-pill-num">{{ b.n }}</span>
              <span class="beat-pill-text">{{ b.label }}</span>
            </div>
          </div>
          <div v-else class="shadow-quick-audio-row">
            <button
              type="button"
              class="mini-audio-chip"
              :disabled="quickSpeaking"
              @click="quickSpeakCurrentWord"
            >
              🔊 听整词
            </button>
            <button
              type="button"
              class="mini-audio-chip"
              :disabled="leading"
              @click="replayFullLead"
            >
              🎵 听四拍
            </button>
          </div>
        </div>

        <!-- 单词卡片 -->
        <div class="content-card-slot">
          <TextbookWordCard
            v-if="phase === 'lead'"
            :word="currentWord"
            :lead-display="leadDisplay"
          />
          <TextbookWordCard
            v-else
            :word="currentWord"
            tone="shadow"
            show-replay-button
            :replay-disabled="quickSpeaking"
            @replay="quickSpeakCurrentWord"
          />
        </div>

        <!-- 跟读录音按钮区 -->
        <div class="practice-tool-slot">
          <div v-if="phase === 'shadow' && shadowRecogSupported()" class="recog-row">
            <button
              type="button"
              class="btn-mic duo-mic-btn"
              :class="{ 'duo-mic-btn--listening': recognitionListening }"
              :disabled="leading"
              :aria-pressed="recognitionListening"
              @click="onStartSpeak"
            >
              <span v-if="recognitionListening" class="duo-wave-bars" aria-hidden="true">
                <i /><i /><i /><i /><i />
              </span>
              <span v-else class="duo-mic-icon-wrap" aria-hidden="true">
                <svg viewBox="0 0 24 24" class="icon-md">
                  <path
                    fill="currentColor"
                    d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"
                  />
                </svg>
              </span>
              <span>{{ recognitionListening ? '正在听你说…（再点识别）' : '点这里开始跟读' }}</span>
            </button>
            <p
              v-if="recogFeedback && !showFeedbackDrawer"
              class="recog-feedback"
              :class="`recog-feedback--${recogFeedbackKind}`"
              role="status"
            >
              {{ recogFeedback }}
            </p>
          </div>
        </div>
      </template>
    </main>

    <!-- 底部操作栏 / 反馈抽屉 -->
    <footer
      class="duo-footer"
      :class="{
        'duo-footer--success': showFeedbackDrawer && recogFeedbackKind === 'success',
        'duo-footer--retry': showFeedbackDrawer && recogFeedbackKind === 'retry',
      }"
    >
      <div v-if="showFeedbackDrawer" class="duo-feedback-head" role="status">
        <span class="duo-feedback-icon" aria-hidden="true">
          <svg v-if="recogFeedbackKind === 'success'" viewBox="0 0 24 24" class="icon-md">
            <path
              fill="currentColor"
              d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"
            />
          </svg>
          <svg v-else viewBox="0 0 24 24" class="icon-md">
            <path
              fill="currentColor"
              d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"
            />
          </svg>
        </span>
        <span class="duo-feedback-text">{{ recogFeedback }}</span>
        <span v-if="recogFeedbackKind === 'success'" class="duo-feedback-xp">+15 XP</span>
      </div>

      <div class="actions" :class="{ row: phase !== 'done' }">
        <template v-if="phase === 'done'">
          <button
            type="button"
            class="btn duo-btn duo-btn--blue"
            @click="emit('startQuiz', unit.id)"
          >
            🧩 玩趣味巩固测验，拿单元皇冠 👑
          </button>
          <div class="actions row">
            <button type="button" class="btn duo-btn duo-btn--outline" @click="handleExit">
              返回地图
            </button>
            <button
              v-if="nextUnit"
              type="button"
              class="btn duo-btn duo-btn--green"
              @click="emit('nextUnit', nextUnit.id)"
            >
              下一单元 · {{ nextUnit.title }}
            </button>
            <button v-else type="button" class="btn duo-btn duo-btn--green" @click="resetAndStart">
              再练一遍
            </button>
          </div>
        </template>

        <template v-else-if="phase === 'lead'">
          <button type="button" class="btn duo-btn duo-btn--waiting" disabled>
            正在领读四拍…
          </button>
          <button type="button" class="btn duo-btn duo-btn--outline" @click="skipToShadow">
            我会读了 · 去跟读
          </button>
        </template>

        <template v-else>
          <button
            type="button"
            class="btn duo-btn duo-btn--outline"
            :disabled="leading"
            @click="replayFullLead"
          >
            再听四拍
          </button>
          <button
            type="button"
            class="btn duo-btn"
            :class="recogFeedbackKind === 'retry' ? 'duo-btn--red' : 'duo-btn--green'"
            :disabled="leading"
            @click="advanceWord(false)"
          >
            {{ recogFeedbackKind === 'success' ? '继续 · 下一个' : '我读完了 · 下一个' }}
          </button>
        </template>
      </div>
    </footer>
  </div>
</template>
