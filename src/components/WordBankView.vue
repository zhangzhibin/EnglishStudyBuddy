<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import {
  PRACTICE_ENTRY_COUNT,
  UNITS,
  getUnitById,
  type UnitWord,
} from '../data/words'
import { useUserSettings } from '../composables/useUserSettings'
import { useStandaloneLeadRead } from '../composables/useStandaloneLeadRead'
import { useLearningProgress } from '../composables/useLearningProgress'
import { cancelSpeech, speak, unlockSpeech } from '../composables/useTts'
import { playTapSfx } from '../utils/duoSfx'
import WordListLeadSheet from './WordListLeadSheet.vue'

const props = defineProps<{
  initialUnitId?: string | null
}>()

const emit = defineEmits<{
  startLesson: [unitId: string]
  startQuiz: [unitId: string]
}>()

type MasteryFilter = 'all' | 'mastered' | 'unmastered'

const { draft } = useUserSettings()
const { masteredWordCount, isWordMastered, wordPracticeCount, isUnitCompleted } =
  useLearningProgress()

const selectedUnitId = ref<string>(props.initialUnitId ?? draft.practiceUnitId)
const searchQuery = ref('')
const masteryFilter = ref<MasteryFilter>('all')
const quickSpeakingEn = ref<string | null>(null)

watch(
  () => props.initialUnitId,
  (val) => {
    if (val) selectedUnitId.value = val
  },
)

const { overlayOpen, leading, word, leadDisplay, play, dismiss, replay } = useStandaloneLeadRead()

interface IndexedWord extends UnitWord {
  unitId: string
  unitOrder: number
  unitTitle: string
}

const allWords = computed<IndexedWord[]>(() =>
  UNITS.flatMap((u) =>
    u.words.map((w) => ({
      ...w,
      unitId: u.id,
      unitOrder: u.order,
      unitTitle: u.title,
    })),
  ),
)

const currentUnit = computed(() =>
  selectedUnitId.value === 'ALL' ? null : (getUnitById(selectedUnitId.value) ?? null),
)

const filteredRows = computed<IndexedWord[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const base =
    selectedUnitId.value === 'ALL' || q.length > 0
      ? allWords.value
      : allWords.value.filter((w) => w.unitId === selectedUnitId.value)

  return base.filter((w) => {
    if (masteryFilter.value === 'mastered' && !isWordMastered(w.en)) return false
    if (masteryFilter.value === 'unmastered' && isWordMastered(w.en)) return false
    if (!q) return true
    return (
      w.en.toLowerCase().includes(q) ||
      w.zh.toLowerCase().includes(q) ||
      (w.note?.toLowerCase().includes(q) ?? false)
    )
  })
})

async function quickSpeakWord(entry: IndexedWord, event: Event) {
  event.stopPropagation()
  playTapSfx()
  dismiss()
  quickSpeakingEn.value = entry.en
  try {
    await unlockSpeech()
    await speak(entry.en, 'en-US')
  } finally {
    if (quickSpeakingEn.value === entry.en) {
      quickSpeakingEn.value = null
    }
  }
}

function openDeepLead(entry: IndexedWord) {
  playTapSfx()
  quickSpeakingEn.value = null
  void play({ en: entry.en, zh: entry.zh })
}

function startCurrentUnitLesson() {
  if (!currentUnit.value) return
  draft.practiceUnitId = currentUnit.value.id
  emit('startLesson', currentUnit.value.id)
}

function startCurrentUnitQuiz() {
  if (!currentUnit.value) return
  draft.practiceUnitId = currentUnit.value.id
  emit('startQuiz', currentUnit.value.id)
}

onUnmounted(() => {
  dismiss()
  cancelSpeech()
})
</script>

<template>
  <div class="wordbank-page">
    <header class="wordbank-head">
      <div class="wordbank-title-row">
        <div>
          <h1 class="wordbank-title">课标词库中心</h1>
          <p class="wordbank-sub">
            2022 小学二级共 {{ PRACTICE_ENTRY_COUNT }} 词 · 已掌握 {{ masteredWordCount }} 词
          </p>
        </div>
        <span class="duo-stat-chip duo-stat-chip--gold">
          ⭐ {{ Math.round((masteredWordCount / PRACTICE_ENTRY_COUNT) * 100) }}%
        </span>
      </div>

      <!-- 搜索框 -->
      <div class="wordbank-search-wrap">
        <svg viewBox="0 0 24 24" class="wordbank-search-icon" aria-hidden="true">
          <path
            fill="currentColor"
            d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"
          />
        </svg>
        <input
          v-model="searchQuery"
          type="text"
          inputmode="search"
          class="wordbank-search"
          placeholder="搜索全部 583 个英文或中文单词…"
          aria-label="搜索单词"
        />
        <button
          v-if="searchQuery"
          type="button"
          class="wordbank-clear-btn"
          aria-label="清空搜索"
          @click="searchQuery = ''"
        >
          ✕
        </button>
      </div>

      <p v-if="searchQuery.trim()" class="wordbank-search-scope">
        正在全部 {{ PRACTICE_ENTRY_COUNT }} 个课标词中搜索，找到 {{ filteredRows.length }} 条结果
      </p>

      <!-- 筛选与单元选择 -->
      <div class="wordbank-controls">
        <select
          v-model="selectedUnitId"
          class="field-select wordbank-unit-select"
          :disabled="Boolean(searchQuery.trim())"
          aria-label="按单元筛选"
        >
          <option value="ALL">全部单元（{{ PRACTICE_ENTRY_COUNT }} 词）</option>
          <option v-for="u in UNITS" :key="u.id" :value="u.id">
            {{ u.order }}. {{ u.title }}（{{ u.words.length }} 词）{{ isUnitCompleted(u.id) ? ' ★' : '' }}
          </option>
        </select>

        <div class="wordbank-filter-pills" role="group" aria-label="按掌握状态筛选">
          <button
            type="button"
            class="filter-pill"
            :class="{ 'filter-pill--active': masteryFilter === 'all' }"
            @click="masteryFilter = 'all'"
          >
            全部
          </button>
          <button
            type="button"
            class="filter-pill"
            :class="{ 'filter-pill--active': masteryFilter === 'unmastered' }"
            @click="masteryFilter = 'unmastered'"
          >
            待学习
          </button>
          <button
            type="button"
            class="filter-pill"
            :class="{ 'filter-pill--active': masteryFilter === 'mastered' }"
            @click="masteryFilter = 'mastered'"
          >
            已掌握
          </button>
        </div>
      </div>

      <!-- 选中具体单元时的快捷开练条 -->
      <div v-if="currentUnit && !searchQuery.trim()" class="wordbank-unit-bar">
        <div class="wordbank-unit-bar-info">
          <strong>第 {{ currentUnit.order }} 单元 · {{ currentUnit.title }}</strong>
          <span>点左侧喇叭速听发音，点卡片听完整四拍</span>
        </div>
        <div class="wordbank-unit-bar-btns">
          <button
            type="button"
            class="btn duo-btn duo-btn--green btn-compact"
            @click="startCurrentUnitLesson"
          >
            跟读本单元
          </button>
          <button
            type="button"
            class="btn duo-btn duo-btn--blue btn-compact"
            @click="startCurrentUnitQuiz"
          >
            测验
          </button>
        </div>
      </div>
    </header>

    <!-- 单词列表 -->
    <div v-if="filteredRows.length === 0" class="wordbank-empty">
      <p class="wordbank-empty-emoji">🔍</p>
      <p class="wordbank-empty-text">没有找到匹配的单词，换个关键词或筛选条件试试吧</p>
    </div>

    <ul v-else class="wordbank-list" role="list">
      <li v-for="(w, i) in filteredRows" :key="`${w.unitId}-${w.en}-${i}`">
        <div
          class="wordbank-card"
          :class="{
            'wordbank-card--active': overlayOpen && word?.en === w.en && word?.zh === w.zh,
            'wordbank-card--mastered': isWordMastered(w.en),
          }"
        >
          <button
            type="button"
            class="wordbank-quick-speak"
            :class="{ 'wordbank-quick-speak--playing': quickSpeakingEn === w.en }"
            :aria-label="`速听 ${w.en}`"
            title="轻点听单词发音"
            @click="quickSpeakWord(w, $event)"
          >
            <svg viewBox="0 0 24 24" class="icon-sm" aria-hidden="true">
              <path
                fill="currentColor"
                d="M3 10v4h4l5 5V5L7 10H3zm13.5 2c0-1.77-1.02-3.29-2.5-4.03v8.06c1.48-.74 2.5-2.26 2.5-4.03zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"
              />
            </svg>
          </button>

          <button
            type="button"
            class="wordbank-card-trigger"
            @click="openDeepLead(w)"
          >
            <div class="wordbank-card-main">
              <div class="wordbank-en-line">
                <span class="wordlist-en">{{ w.en }}</span>
                <span v-if="w.note" class="wordbank-note">{{ w.note }}</span>
              </div>
              <span
                v-if="selectedUnitId === 'ALL' || searchQuery.trim()"
                class="wordbank-unit-tag"
              >
                第 {{ w.unitOrder }} 单元 · {{ w.unitTitle }}
              </span>
            </div>

            <div class="wordbank-card-right">
              <span class="wordlist-zh">{{ w.zh }}</span>
              <span
                v-if="wordPracticeCount(w.en) > 0"
                class="wordbank-star-tag"
                :title="`已练 ${wordPracticeCount(w.en)} 次`"
              >
                ★ ×{{ wordPracticeCount(w.en) }}
              </span>
            </div>
          </button>
        </div>
      </li>
    </ul>

    <WordListLeadSheet
      :open="overlayOpen"
      :word="word"
      :leading="leading"
      :lead-display="leadDisplay"
      @close="dismiss"
      @replay="replay"
    />
  </div>
</template>
