<script setup lang="ts">
import { computed } from 'vue'
import TextbookWordCard from './TextbookWordCard.vue'
import type { WordEntry } from '../data/words'
import type { LeadDisplay } from '../composables/useLeadSequence'

const props = defineProps<{
  open: boolean
  word: WordEntry | null
  leading: boolean
  leadDisplay: LeadDisplay | null
}>()

const emit = defineEmits<{
  close: []
  replay: []
}>()

const BEATS = [
  { n: 1, label: '听词' },
  { n: 2, label: '拼读' },
  { n: 3, label: '再听' },
  { n: 4, label: '释义' },
] as const

const statusLabel = computed(() => {
  if (props.leading && props.leadDisplay) return props.leadDisplay.hint
  if (props.leading) return '准备领读…'
  return '点读完成，可以再听一遍'
})
</script>

<template>
  <div v-if="open && word" class="wordlist-sheet-root" role="presentation">
    <button
      type="button"
      class="wordlist-sheet-backdrop"
      aria-label="关闭领读"
      @click="emit('close')"
    />
    <div class="wordlist-sheet" role="dialog" aria-modal="true" :aria-label="`${word.en} 领读`">
      <div class="sheet-handle" aria-hidden="true" />
      <header class="wordlist-sheet-head">
        <p class="wordlist-sheet-status" role="status">{{ statusLabel }}</p>
        <button type="button" class="wordlist-sheet-close" aria-label="关闭" @click="emit('close')">
          <svg viewBox="0 0 24 24" class="icon-sm" aria-hidden="true">
            <path
              fill="currentColor"
              d="M18.3 5.71a1 1 0 0 0-1.41 0L12 10.59 7.11 5.7A1 1 0 1 0 5.7 7.11L10.59 12 5.7 16.89a1 1 0 1 0 1.41 1.41L12 13.41l4.89 4.89a1 1 0 0 0 1.41-1.41L13.41 12l4.89-4.89a1 1 0 0 0 0-1.4z"
            />
          </svg>
        </button>
      </header>

      <div class="beat-stepper" aria-hidden="true">
        <div
          v-for="b in BEATS"
          :key="b.n"
          class="beat-pill"
          :class="{
            'beat-pill--active': leading && leadDisplay?.beat === b.n,
            'beat-pill--done': leading && (leadDisplay?.beat ?? 0) > b.n,
          }"
        >
          <span class="beat-pill-num">{{ b.n }}</span>
          <span class="beat-pill-text">{{ b.label }}</span>
        </div>
      </div>

      <TextbookWordCard
        :word="word"
        :lead-display="leading ? leadDisplay : null"
        tone="welcome"
      />

      <footer class="wordlist-sheet-actions">
        <button type="button" class="btn duo-btn duo-btn--blue" :disabled="leading" @click="emit('replay')">
          {{ leading ? '正在领读…' : '再听四拍' }}
        </button>
        <button type="button" class="btn duo-btn duo-btn--outline" @click="emit('close')">
          关闭
        </button>
      </footer>
    </div>
  </div>
</template>
