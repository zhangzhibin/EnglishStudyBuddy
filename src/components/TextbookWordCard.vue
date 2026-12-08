<script setup lang="ts">
import { computed } from 'vue'
import type { WordEntry } from '../data/words'
import type { LeadDisplay } from '../composables/useLeadSequence'

/** 课本正文卡：保留印刷体字体，按多邻国风格强化拼读字母块与节奏反馈 */
export type TextbookCardTone = 'default' | 'shadow' | 'welcome'

const props = withDefaults(
  defineProps<{
    word: WordEntry & { note?: string }
    tone?: TextbookCardTone
    /** 有值时按领读四拍展示；无值时静态英+中 */
    leadDisplay?: LeadDisplay | null
    /** 欢迎态英文高亮 */
    englishPreview?: boolean
    /** 跟读阶段显示快捷发音喇叭按钮 */
    showReplayButton?: boolean
    replayDisabled?: boolean
  }>(),
  {
    tone: 'default',
    leadDisplay: null,
    englishPreview: false,
    showReplayButton: false,
    replayDisabled: false,
  },
)

const emit = defineEmits<{
  replay: []
}>()

const chars = computed(() => props.word.en.split(''))
const isLongWord = computed(() => props.word.en.length >= 9)

function isLetter(ch: string): boolean {
  return /[a-zA-Z]/.test(ch)
}

function isPassedLetter(index: number): boolean {
  const active = props.leadDisplay?.activeLetterIndex
  return typeof active === 'number' && index < active
}
</script>

<template>
  <div
    class="textbook-card stage-card"
    :class="{
      'textbook-card--shadow': tone === 'shadow',
      'textbook-card--welcome': tone === 'welcome',
      'textbook-card--beat-2': leadDisplay?.beat === 2,
      'textbook-card--beat-3': leadDisplay?.beat === 3,
      'textbook-card--beat-4': leadDisplay?.beat === 4,
    }"
  >
    <button
      v-if="showReplayButton && !leadDisplay"
      type="button"
      class="card-speaker-btn"
      :disabled="replayDisabled"
      aria-label="再听一遍"
      title="再听一遍"
      @click="emit('replay')"
    >
      <svg viewBox="0 0 24 24" class="card-speaker-icon" aria-hidden="true">
        <path
          fill="currentColor"
          d="M3 10v4h4l5 5V5L7 10H3zm13.5 2c0-1.77-1.02-3.29-2.5-4.03v8.06c1.48-.74 2.5-2.26 2.5-4.03zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"
        />
      </svg>
    </button>

    <div class="textbook-body" aria-live="polite">
      <template v-if="leadDisplay">
        <!-- 第 2 拍：多邻国风格跳动字母拼读块 -->
        <div
          v-if="leadDisplay.beat === 2"
          class="spell-tiles"
          :class="{ 'spell-tiles--compact': isLongWord }"
          :aria-label="word.en"
        >
          <template v-for="(ch, i) in chars" :key="`${word.en}-${i}`">
            <span v-if="ch === ' '" class="spell-space" aria-hidden="true" />
            <span v-else-if="!isLetter(ch)" class="spell-punct">{{ ch }}</span>
            <span
              v-else
              class="spell-tile"
              :class="{
                'spell-tile--active': leadDisplay.activeLetterIndex === i,
                'spell-tile--done': isPassedLetter(i),
              }"
            >
              {{ ch }}
            </span>
          </template>
        </div>

        <!-- 第 3 拍：整词高亮强化 -->
        <p v-else-if="leadDisplay.beat === 3" class="word-main word-beat-highlight">
          {{ word.en }}
        </p>

        <!-- 第 4 拍：中文释义特写 -->
        <div v-else-if="leadDisplay.beat === 4" class="word-zh-stage">
          <span class="word-zh-pill">中文意思</span>
          <p class="word-zh word-zh-lead word-zh--solo">{{ leadDisplay.main }}</p>
        </div>

        <!-- 第 1 拍：听整词 -->
        <p v-else class="word-main word-beat-one">
          {{ leadDisplay.main }}
        </p>
      </template>

      <template v-else>
        <p class="word-main" :class="{ preview: englishPreview }">{{ word.en }}</p>
        <p v-if="word.note" class="word-note-pill">{{ word.note }}</p>
        <p class="word-zh">{{ word.zh }}</p>
      </template>
    </div>
  </div>
</template>
