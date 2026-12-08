import { computed, reactive, readonly, watch } from 'vue'
import type { Unit } from '../data/words'

const PROGRESS_STORAGE_KEY = 'englishbuddy-progress-v2'
const LEGACY_PROGRESS_KEY = 'englishbuddy-progress-v1'

export interface LearningProgress {
  /** 已完成四拍跟读课的单元 id */
  completedUnitIds: string[]
  /** 已通关趣味巩固测验的单元 id（金色皇冠） */
  quizPassedUnitIds: string[]
  /** 每个单词累计练过/答对的次数（key 为 word.en） */
  masteredWords: Record<string, number>
  /** 总经验值 XP */
  xp: number
  /** 今日经验值 XP */
  todayXp: number
  /** 今日日期 YYYY-MM-DD（用于重置 todayXp） */
  todayXpDate: string
  /** 连续练习天数 */
  streakDays: number
  /** 最近练习日期 YYYY-MM-DD */
  lastPracticeDate: string
}

function todayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function yesterdayIso(): string {
  const now = new Date()
  now.setDate(now.getDate() - 1)
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function createEmptyProgress(): LearningProgress {
  return {
    completedUnitIds: [],
    quizPassedUnitIds: [],
    masteredWords: {},
    xp: 0,
    todayXp: 0,
    todayXpDate: todayIso(),
    streakDays: 0,
    lastPracticeDate: '',
  }
}

function loadProgress(): LearningProgress {
  if (typeof localStorage === 'undefined') return createEmptyProgress()
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY) ?? localStorage.getItem(LEGACY_PROGRESS_KEY)
    if (!raw) return createEmptyProgress()
    const parsed = JSON.parse(raw) as Partial<LearningProgress> & { totalWordsPracticed?: number }
    const today = todayIso()
    const xpFromLegacy =
      typeof parsed.xp === 'number'
        ? parsed.xp
        : typeof parsed.totalWordsPracticed === 'number'
          ? parsed.totalWordsPracticed * 10
          : 0

    const mastered: Record<string, number> = {}
    if (parsed.masteredWords && typeof parsed.masteredWords === 'object') {
      for (const [k, v] of Object.entries(parsed.masteredWords)) {
        if (typeof v === 'number' && v > 0) mastered[k] = v
      }
    }

    return {
      completedUnitIds: Array.isArray(parsed.completedUnitIds)
        ? parsed.completedUnitIds.filter((id): id is string => typeof id === 'string')
        : [],
      quizPassedUnitIds: Array.isArray(parsed.quizPassedUnitIds)
        ? parsed.quizPassedUnitIds.filter((id): id is string => typeof id === 'string')
        : [],
      masteredWords: mastered,
      xp: Math.max(0, xpFromLegacy),
      todayXp: parsed.todayXpDate === today && typeof parsed.todayXp === 'number' ? parsed.todayXp : 0,
      todayXpDate: today,
      streakDays:
        typeof parsed.streakDays === 'number' && parsed.streakDays >= 0 ? parsed.streakDays : 0,
      lastPracticeDate: typeof parsed.lastPracticeDate === 'string' ? parsed.lastPracticeDate : '',
    }
  } catch {
    return createEmptyProgress()
  }
}

const state = reactive<LearningProgress>(loadProgress())

watch(
  state,
  () => {
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* ignore quota */
    }
  },
  { deep: true },
)

function touchStreakAndToday(): void {
  const today = todayIso()
  if (state.todayXpDate !== today) {
    state.todayXp = 0
    state.todayXpDate = today
  }
  if (state.lastPracticeDate === today) return
  if (state.lastPracticeDate === yesterdayIso()) {
    state.streakDays = Math.max(1, state.streakDays + 1)
  } else {
    state.streakDays = 1
  }
  state.lastPracticeDate = today
}

function addXp(amount: number): void {
  if (amount <= 0) return
  touchStreakAndToday()
  state.xp += amount
  state.todayXp += amount
}

export function recordWordMastered(wordEn: string, xpReward = 10): void {
  addXp(xpReward)
  const key = wordEn.trim()
  if (!key) return
  state.masteredWords[key] = (state.masteredWords[key] ?? 0) + 1
}

export function recordUnitLessonCompleted(unitId: string, bonusXp = 30): void {
  addXp(bonusXp)
  if (!state.completedUnitIds.includes(unitId)) {
    state.completedUnitIds.push(unitId)
  }
}

export function recordUnitQuizPassed(unitId: string, bonusXp = 40): void {
  addXp(bonusXp)
  if (!state.quizPassedUnitIds.includes(unitId)) {
    state.quizPassedUnitIds.push(unitId)
  }
}

export function resetLearningProgress(): void {
  Object.assign(state, createEmptyProgress())
}

export function useLearningProgress() {
  const masteredWordCount = computed(() => Object.keys(state.masteredWords).length)

  function isWordMastered(wordEn: string): boolean {
    return (state.masteredWords[wordEn.trim()] ?? 0) > 0
  }

  function wordPracticeCount(wordEn: string): number {
    return state.masteredWords[wordEn.trim()] ?? 0
  }

  function isUnitCompleted(unitId: string): boolean {
    return state.completedUnitIds.includes(unitId)
  }

  function isUnitCrowned(unitId: string): boolean {
    return state.quizPassedUnitIds.includes(unitId)
  }

  function unitMasteredCount(unit: Unit): number {
    return unit.words.filter((w) => isWordMastered(w.en)).length
  }

  return {
    progress: readonly(state),
    masteredWordCount,
    isWordMastered,
    wordPracticeCount,
    isUnitCompleted,
    isUnitCrowned,
    unitMasteredCount,
  }
}
