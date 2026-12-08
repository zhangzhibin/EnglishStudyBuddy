<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { useUserSettings } from './composables/useUserSettings'
import { cancelSpeech, unlockSpeech } from './composables/useTts'
import { disposeShadowAsr } from './composables/useShadowAsr'
import AppShellNav, { type ShellTab } from './components/AppShellNav.vue'
import LearnPathView from './components/LearnPathView.vue'
import WordBankView from './components/WordBankView.vue'
import SettingsView from './components/SettingsView.vue'
import LessonArenaView from './components/LessonArenaView.vue'
import QuizArenaView from './components/QuizArenaView.vue'

type ActiveArena =
  | { kind: 'lesson'; unitId: string }
  | { kind: 'quiz'; unitId: string }
  | null

const { draft: userSettings } = useUserSettings()

const activeTab = ref<ShellTab>('path')
const activeArena = ref<ActiveArena>(null)
const wordBankFocusUnitId = ref<string | null>(null)

function onSelectTab(tab: ShellTab) {
  cancelSpeech()
  if (tab !== 'wordbank') wordBankFocusUnitId.value = null
  activeTab.value = tab
}

function openLesson(unitId: string) {
  userSettings.practiceUnitId = unitId
  void unlockSpeech()
  activeArena.value = { kind: 'lesson', unitId }
}

function openQuiz(unitId: string) {
  userSettings.practiceUnitId = unitId
  void unlockSpeech()
  activeArena.value = { kind: 'quiz', unitId }
}

function openUnitWords(unitId: string) {
  wordBankFocusUnitId.value = unitId
  activeTab.value = 'wordbank'
}

function exitArena() {
  cancelSpeech()
  activeArena.value = null
}

onUnmounted(() => {
  cancelSpeech()
  disposeShadowAsr()
})
</script>

<template>
  <!-- 全屏沉浸式课室：四拍领读跟读 / 趣味巩固测验 -->
  <LessonArenaView
    v-if="activeArena?.kind === 'lesson'"
    :unit-id="activeArena.unitId"
    @exit="exitArena"
    @start-quiz="openQuiz"
    @next-unit="openLesson"
  />
  <QuizArenaView
    v-else-if="activeArena?.kind === 'quiz'"
    :unit-id="activeArena.unitId"
    @exit="exitArena"
    @start-lesson="openLesson"
    @next-unit="openLesson"
  />

  <!-- 多邻国主应用外壳：桌面侧边栏 + 移动底部导航 -->
  <div v-else class="duo-shell">
    <AppShellNav :active-tab="activeTab" @select="onSelectTab" />

    <main class="duo-shell-content">
      <LearnPathView
        v-if="activeTab === 'path'"
        @start-lesson="openLesson"
        @start-quiz="openQuiz"
        @open-unit-words="openUnitWords"
      />
      <WordBankView
        v-else-if="activeTab === 'wordbank'"
        :initial-unit-id="wordBankFocusUnitId"
        @start-lesson="openLesson"
        @start-quiz="openQuiz"
      />
      <SettingsView v-else />
    </main>
  </div>
</template>
