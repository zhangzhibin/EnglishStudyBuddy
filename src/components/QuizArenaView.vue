<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { UNITS, getUnitById, type UnitWord } from '../data/words'
import { cancelSpeech, speak, unlockSpeech } from '../composables/useTts'
import {
  recordUnitQuizPassed,
  recordWordMastered,
  useLearningProgress,
} from '../composables/useLearningProgress'
import { playCorrectSfx, playRetrySfx, playTapSfx, playVictorySfx } from '../utils/duoSfx'
import BuddyMascot, { type MascotMood } from './BuddyMascot.vue'

const props = defineProps<{
  unitId: string
}>()

const emit = defineEmits<{
  exit: []
  startLesson: [unitId: string]
  nextUnit: [unitId: string]
}>()

type QuestionKind = 'listen-choice' | 'tile-spell'

interface QuizQuestion {
  uid: string
  kind: QuestionKind
  word: UnitWord
  choices: UnitWord[]
  scrambledTiles: { id: number; ch: string }[]
}

const { progress } = useLearningProgress()

const unit = computed(() => getUnitById(props.unitId) ?? UNITS[0]!)
const nextUnit = computed(() => {
  const idx = UNITS.findIndex((u) => u.id === unit.value.id)
  if (idx < 0 || idx >= UNITS.length - 1) return null
  return UNITS[idx + 1]
})

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = copy[i]!
    copy[i] = copy[j]!
    copy[j] = tmp
  }
  return copy
}

function canSpellWithTiles(en: string): boolean {
  return /^[a-zA-Z]{2,9}$/.test(en)
}

function buildQuestionsForUnit(targetUnit: typeof unit.value): QuizQuestion[] {
  const allPool = UNITS.flatMap((u) => u.words)
  const picked = shuffle(targetUnit.words).slice(0, Math.min(8, targetUnit.words.length))

  return picked.map((word, idx) => {
    const useSpell = idx % 2 === 1 && canSpellWithTiles(word.en)
    const distractors = shuffle(
      [...targetUnit.words, ...allPool].filter(
        (candidate) => candidate.en !== word.en && candidate.zh !== word.zh,
      ),
    )
    const uniqueDistractors: UnitWord[] = []
    for (const d of distractors) {
      if (!uniqueDistractors.some((u) => u.zh === d.zh)) {
        uniqueDistractors.push(d)
      }
      if (uniqueDistractors.length >= 3) break
    }
    const choices = shuffle([word, ...uniqueDistractors])

    const letters = word.en.split('').map((ch, i) => ({ id: i, ch }))
    let scrambled = shuffle(letters)
    if (letters.length > 2 && scrambled.map((x) => x.ch).join('') === word.en) {
      scrambled = [...scrambled.slice(1), scrambled[0]!]
    }

    return {
      uid: `${word.en}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      kind: useSpell ? 'tile-spell' : 'listen-choice',
      word,
      choices,
      scrambledTiles: scrambled,
    }
  })
}

const queue = ref<QuizQuestion[]>([])
const totalInitial = ref(0)
const solvedCount = ref(0)
const attempts = ref(0)
const firstTryCorrect = ref(0)
const sessionXp = ref(0)
const speaking = ref(false)
const blindListen = ref(false)

/** 听音选义当前选中项 */
const selectedChoiceEn = ref<string | null>(null)
/** 字母块拼词当前已放入槽位的 tile id 顺序 */
const placedTileIds = ref<number[]>([])

/** 检查结果状态：null 表示作答中 */
const checkedResult = ref<'correct' | 'wrong' | null>(null)
const quizDone = ref(false)

const currentQuestion = computed<QuizQuestion | null>(() => queue.value[0] ?? null)

const progressPercent = computed(() => {
  if (quizDone.value) return 100
  if (totalInitial.value === 0) return 0
  return Math.min(98, Math.max(6, Math.round((solvedCount.value / totalInitial.value) * 100)))
})

const accuracyPercent = computed(() => {
  if (attempts.value === 0) return 100
  return Math.round((firstTryCorrect.value / attempts.value) * 100)
})

const placedTiles = computed(() => {
  const q = currentQuestion.value
  if (!q) return []
  return placedTileIds.value
    .map((id) => q.scrambledTiles.find((t) => t.id === id))
    .filter((t): t is { id: number; ch: string } => Boolean(t))
})

const assembledWord = computed(() => placedTiles.value.map((t) => t.ch).join(''))

const canCheck = computed(() => {
  const q = currentQuestion.value
  if (!q || checkedResult.value !== null) return false
  if (q.kind === 'listen-choice') return selectedChoiceEn.value !== null
  return placedTileIds.value.length === q.word.en.length
})

const mascotMood = computed<MascotMood>(() => {
  if (quizDone.value) return 'done'
  if (checkedResult.value === 'correct') return 'success'
  if (checkedResult.value === 'wrong') return 'retry'
  if (speaking.value) return 'lead'
  return 'welcome'
})

const mascotPrompt = computed(() => {
  const q = currentQuestion.value
  if (!q) return ''
  if (checkedResult.value === 'correct') return '答对啦！你记得真牢！'
  if (checkedResult.value === 'wrong') return `别灰心，记住「${q.word.en}」是「${q.word.zh}」，稍后再来一次！`
  if (q.kind === 'listen-choice') {
    return blindListen.value ? '仔细听发音，选出正确的中文意思！' : '听一听、看一看，选出正确的中文意思！'
  }
  return '按顺序点选下面的字母块，拼出这个单词吧！'
})

async function playQuestionAudio(wordEn?: string) {
  const text = wordEn ?? currentQuestion.value?.word.en
  if (!text) return
  speaking.value = true
  try {
    await unlockSpeech()
    await speak(text, 'en-US')
  } finally {
    speaking.value = false
  }
}

function selectChoice(choiceEn: string) {
  if (checkedResult.value !== null) return
  playTapSfx()
  selectedChoiceEn.value = choiceEn
}

function tapBankTile(tileId: number) {
  if (checkedResult.value !== null) return
  if (placedTileIds.value.includes(tileId)) return
  playTapSfx()
  placedTileIds.value = [...placedTileIds.value, tileId]
}

function removePlacedTile(tileId: number) {
  if (checkedResult.value !== null) return
  playTapSfx()
  placedTileIds.value = placedTileIds.value.filter((id) => id !== tileId)
}

function clearPlacedTiles() {
  if (checkedResult.value !== null || placedTileIds.value.length === 0) return
  playTapSfx()
  placedTileIds.value = []
}

function checkAnswer() {
  const q = currentQuestion.value
  if (!q || !canCheck.value) return

  attempts.value += 1
  const isCorrect =
    q.kind === 'listen-choice'
      ? selectedChoiceEn.value === q.word.en
      : assembledWord.value.toLowerCase() === q.word.en.toLowerCase()

  if (isCorrect) {
    checkedResult.value = 'correct'
    firstTryCorrect.value += 1
    recordWordMastered(q.word.en, 15)
    sessionXp.value += 15
    playCorrectSfx()
  } else {
    checkedResult.value = 'wrong'
    playRetrySfx()
    void playQuestionAudio(q.word.en)
  }
}

function continueNext() {
  const q = currentQuestion.value
  if (!q) return
  playTapSfx()

  const wasCorrect = checkedResult.value === 'correct'
  const rest = queue.value.slice(1)
  if (wasCorrect) {
    solvedCount.value += 1
    queue.value = rest
  } else {
    // 错题放回队尾重练，确保全部掌握
    queue.value = [...rest, { ...q, uid: `${q.uid}-retry` }]
  }

  selectedChoiceEn.value = null
  placedTileIds.value = []
  checkedResult.value = null

  if (queue.value.length === 0) {
    recordUnitQuizPassed(unit.value.id, 40)
    sessionXp.value += 40
    quizDone.value = true
    playVictorySfx()
    return
  }

  void playQuestionAudio(queue.value[0]!.word.en)
}

function initQuiz() {
  cancelSpeech()
  const built = buildQuestionsForUnit(unit.value)
  queue.value = built
  totalInitial.value = built.length
  solvedCount.value = 0
  attempts.value = 0
  firstTryCorrect.value = 0
  sessionXp.value = 0
  selectedChoiceEn.value = null
  placedTileIds.value = []
  checkedResult.value = null
  quizDone.value = false
  if (built[0]) {
    void playQuestionAudio(built[0].word.en)
  }
}

function onKeydown(e: KeyboardEvent) {
  if (quizDone.value) return
  if (e.key === 'Enter') {
    if (checkedResult.value !== null) {
      e.preventDefault()
      continueNext()
    } else if (canCheck.value) {
      e.preventDefault()
      checkAnswer()
    }
    return
  }
  const q = currentQuestion.value
  if (q?.kind === 'listen-choice' && checkedResult.value === null) {
    const idx = Number(e.key) - 1
    if (idx >= 0 && idx < q.choices.length) {
      selectChoice(q.choices[idx]!.en)
    }
  }
}

function handleExit() {
  playTapSfx()
  cancelSpeech()
  emit('exit')
}

watch(
  () => props.unitId,
  () => {
    initQuiz()
  },
)

onMounted(() => {
  initQuiz()
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  cancelSpeech()
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="arena-root">
    <!-- 顶部进度栏 -->
    <header class="arena-topbar">
      <button
        type="button"
        class="arena-close-btn"
        aria-label="退出测验"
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

      <div class="duo-progress-wrap">
        <div class="duo-progress-track">
          <div class="duo-progress-fill duo-progress-fill--gold" :style="{ width: `${progressPercent}%` }">
            <span class="duo-progress-shine" aria-hidden="true" />
          </div>
        </div>
        <span class="duo-progress-count">{{ solvedCount }}/{{ totalInitial }}</span>
      </div>

      <span class="duo-stat-chip duo-stat-chip--gold">
        👑 +{{ sessionXp }}
      </span>
    </header>

    <main class="arena-main" :class="{ 'arena-main--done': quizDone }">
      <!-- 测验通关庆祝 -->
      <section v-if="quizDone" class="duo-done-stage" aria-live="polite">
        <div class="duo-done-hero">
          <span class="duo-confetti duo-confetti--1" aria-hidden="true">👑</span>
          <span class="duo-confetti duo-confetti--2" aria-hidden="true">★</span>
          <span class="duo-confetti duo-confetti--3" aria-hidden="true">✦</span>
          <BuddyMascot mood="done" :size="120" />
        </div>

        <h2 class="done-title">恭喜获得单元皇冠！</h2>
        <p class="done-sub">第 {{ unit.order }} 单元「{{ unit.title }}」测验全部掌握！</p>

        <div class="duo-reward-grid">
          <div class="duo-reward-card duo-reward-card--gold">
            <span class="duo-reward-label">测验奖励</span>
            <strong class="duo-reward-value">+{{ sessionXp }} XP</strong>
          </div>
          <div class="duo-reward-card duo-reward-card--green">
            <span class="duo-reward-label">一次正确率</span>
            <strong class="duo-reward-value">{{ accuracyPercent }}%</strong>
          </div>
          <div class="duo-reward-card duo-reward-card--blue">
            <span class="duo-reward-label">连续学习</span>
            <strong class="duo-reward-value">🔥 {{ progress.streakDays }} 天</strong>
          </div>
        </div>
      </section>

      <!-- 测验作答区 -->
      <template v-else-if="currentQuestion">
        <div class="duo-coach-row" role="status">
          <BuddyMascot :mood="mascotMood" :size="64" />
          <div class="duo-speech-bubble">
            <div class="duo-bubble-meta">
              <span class="duo-phase-badge duo-phase-badge--lead">
                {{ currentQuestion.kind === 'listen-choice' ? '听音选义' : '字母拼词' }}
              </span>
              <span class="duo-unit-crumb">{{ unit.title }}</span>
            </div>
            <p class="duo-bubble-text">{{ mascotPrompt }}</p>
          </div>
        </div>

        <!-- 题型 1：听音选中文 -->
        <section v-if="currentQuestion.kind === 'listen-choice'" class="quiz-stage">
          <div class="quiz-prompt-card">
            <button
              type="button"
              class="quiz-audio-hero-btn"
              :class="{ 'quiz-audio-hero-btn--playing': speaking }"
              @click="playQuestionAudio()"
            >
              <svg viewBox="0 0 24 24" class="icon-lg" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M3 10v4h4l5 5V5L7 10H3zm13.5 2c0-1.77-1.02-3.29-2.5-4.03v8.06c1.48-.74 2.5-2.26 2.5-4.03zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"
                />
              </svg>
            </button>

            <div class="quiz-prompt-word-wrap">
              <p v-if="!blindListen || checkedResult !== null" class="quiz-prompt-en">
                {{ currentQuestion.word.en }}
              </p>
              <p v-else class="quiz-prompt-blind">点击喇叭仔细听读音</p>
              <button
                type="button"
                class="quiz-blind-toggle"
                @click="blindListen = !blindListen"
              >
                {{ blindListen ? '👁 显示英文' : '🙈 切换盲听挑战' }}
              </button>
            </div>
          </div>

          <div class="quiz-choices-grid">
            <button
              v-for="(choice, idx) in currentQuestion.choices"
              :key="choice.en"
              type="button"
              class="quiz-choice-card"
              :class="{
                'quiz-choice-card--selected': selectedChoiceEn === choice.en && checkedResult === null,
                'quiz-choice-card--correct':
                  checkedResult !== null && choice.en === currentQuestion.word.en,
                'quiz-choice-card--wrong':
                  checkedResult === 'wrong' && selectedChoiceEn === choice.en,
              }"
              :disabled="checkedResult !== null"
              @click="selectChoice(choice.en)"
            >
              <span class="quiz-keycap">{{ idx + 1 }}</span>
              <span class="quiz-choice-text">{{ choice.zh }}</span>
            </button>
          </div>
        </section>

        <!-- 题型 2：多邻国字母块拼单词 -->
        <section v-else class="quiz-stage">
          <div class="quiz-spell-prompt">
            <button
              type="button"
              class="quiz-audio-mini-btn"
              aria-label="听发音提示"
              @click="playQuestionAudio()"
            >
              🔊 听提示
            </button>
            <p class="quiz-spell-zh">{{ currentQuestion.word.zh }}</p>
            <p v-if="currentQuestion.word.note" class="word-note-pill">{{ currentQuestion.word.note }}</p>
          </div>

          <!-- 拼词答案槽 -->
          <div
            class="quiz-answer-tray"
            :class="{
              'quiz-answer-tray--correct': checkedResult === 'correct',
              'quiz-answer-tray--wrong': checkedResult === 'wrong',
            }"
          >
            <div class="quiz-answer-slots">
              <button
                v-for="tile in placedTiles"
                :key="tile.id"
                type="button"
                class="quiz-letter-tile quiz-letter-tile--placed"
                :disabled="checkedResult !== null"
                @click="removePlacedTile(tile.id)"
              >
                {{ tile.ch }}
              </button>
              <span
                v-for="emptyIdx in Math.max(0, currentQuestion.word.en.length - placedTiles.length)"
                :key="`slot-${emptyIdx}`"
                class="quiz-empty-slot"
                aria-hidden="true"
              />
            </div>

            <button
              v-if="placedTiles.length > 0 && checkedResult === null"
              type="button"
              class="quiz-clear-tray-btn"
              @click="clearPlacedTiles"
            >
              重拼
            </button>
          </div>

          <!-- 备选打乱字母块库 -->
          <div class="quiz-tile-bank">
            <button
              v-for="tile in currentQuestion.scrambledTiles"
              :key="tile.id"
              type="button"
              class="quiz-letter-tile"
              :class="{ 'quiz-letter-tile--used': placedTileIds.includes(tile.id) }"
              :disabled="placedTileIds.includes(tile.id) || checkedResult !== null"
              @click="tapBankTile(tile.id)"
            >
              {{ tile.ch }}
            </button>
          </div>
        </section>
      </template>
    </main>

    <!-- 底部检查 / 红绿反馈抽屉 -->
    <footer
      class="duo-footer"
      :class="{
        'duo-footer--success': checkedResult === 'correct',
        'duo-footer--retry': checkedResult === 'wrong',
      }"
    >
      <div v-if="checkedResult && currentQuestion" class="duo-feedback-head" role="status">
        <span class="duo-feedback-icon" aria-hidden="true">
          <svg v-if="checkedResult === 'correct'" viewBox="0 0 24 24" class="icon-md">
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
        <span class="duo-feedback-text">
          <template v-if="checkedResult === 'correct'">
            太棒了！{{ currentQuestion.word.en }} = {{ currentQuestion.word.zh }}
          </template>
          <template v-else>
            正确答案：{{ currentQuestion.word.en }}（{{ currentQuestion.word.zh }}）
          </template>
        </span>
        <span v-if="checkedResult === 'correct'" class="duo-feedback-xp">+15 XP</span>
      </div>

      <div class="actions" :class="{ row: quizDone }">
        <template v-if="quizDone">
          <button type="button" class="btn duo-btn duo-btn--outline" @click="handleExit">
            返回地图
          </button>
          <button
            v-if="nextUnit"
            type="button"
            class="btn duo-btn duo-btn--green"
            @click="emit('nextUnit', nextUnit.id)"
          >
            去第 {{ nextUnit.order }} 单元 · {{ nextUnit.title }}
          </button>
          <button v-else type="button" class="btn duo-btn duo-btn--green" @click="initQuiz">
            再测一遍
          </button>
        </template>

        <template v-else-if="checkedResult === null">
          <button
            type="button"
            class="btn duo-btn duo-btn--green duo-btn--lg"
            :disabled="!canCheck"
            @click="checkAnswer"
          >
            检查答案
          </button>
        </template>

        <template v-else>
          <button
            type="button"
            class="btn duo-btn duo-btn--lg"
            :class="checkedResult === 'correct' ? 'duo-btn--green' : 'duo-btn--red'"
            @click="continueNext"
          >
            继续
          </button>
        </template>
      </div>
    </footer>
  </div>
</template>
