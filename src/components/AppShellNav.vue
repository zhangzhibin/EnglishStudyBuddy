<script setup lang="ts">
import { PRACTICE_ENTRY_COUNT } from '../data/words'
import { useLearningProgress } from '../composables/useLearningProgress'

export type ShellTab = 'path' | 'wordbank' | 'settings'

defineProps<{
  activeTab: ShellTab
}>()

const emit = defineEmits<{
  select: [tab: ShellTab]
}>()

const { progress, masteredWordCount } = useLearningProgress()

const NAV_ITEMS: { id: ShellTab; label: string; icon: string }[] = [
  { id: 'path', label: '学习', icon: 'path' },
  { id: 'wordbank', label: '词库', icon: 'book' },
  { id: 'settings', label: '设置', icon: 'settings' },
]
</script>

<template>
  <!-- 桌面端左侧多邻国侧边栏 -->
  <aside class="duo-sidebar" aria-label="主导航">
    <div class="duo-sidebar-brand">
      <span class="duo-logo-mark" aria-hidden="true">🦉</span>
      <div class="duo-logo-text">
        <span class="duo-logo-title">EnglishBuddy</span>
        <span class="duo-logo-sub">课标单词跟读</span>
      </div>
    </div>

    <nav class="duo-sidebar-nav">
      <button
        v-for="item in NAV_ITEMS"
        :key="item.id"
        type="button"
        class="duo-nav-item"
        :class="{ 'duo-nav-item--active': activeTab === item.id }"
        @click="emit('select', item.id)"
      >
        <span class="duo-nav-icon" aria-hidden="true">
          <svg v-if="item.icon === 'path'" viewBox="0 0 24 24" class="icon-md">
            <path
              fill="currentColor"
              d="M12 3 2 12h3v8h6v-6h2v6h6v-8h3L12 3z"
            />
          </svg>
          <svg v-else-if="item.icon === 'book'" viewBox="0 0 24 24" class="icon-md">
            <path
              fill="currentColor"
              d="M18 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM9 4h2v5l-1-.75L9 9V4zm9 16H6V4h1v9l3-2.25L13 13V4h5v16z"
            />
          </svg>
          <svg v-else viewBox="0 0 24 24" class="icon-md">
            <path
              fill="currentColor"
              d="M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"
            />
          </svg>
        </span>
        <span class="duo-nav-label">{{ item.label }}</span>
      </button>
    </nav>

    <div class="duo-sidebar-stats">
      <div class="sidebar-stat-card">
        <span class="sidebar-stat-title">今日目标</span>
        <div class="sidebar-xp-row">
          <span class="sidebar-xp-num">⚡ {{ progress.todayXp }} XP</span>
          <span class="sidebar-xp-goal">/ 100 XP</span>
        </div>
        <div class="duo-mini-bar">
          <div
            class="duo-mini-bar-fill"
            :style="{ width: `${Math.min(100, Math.round((progress.todayXp / 100) * 100))}%` }"
          />
        </div>
      </div>

      <div class="sidebar-stat-pills">
        <span class="duo-stat-chip duo-stat-chip--flame" title="连续学习天数">
          🔥 {{ progress.streakDays }} 天
        </span>
        <span class="duo-stat-chip duo-stat-chip--gold" title="已掌握单词">
          ⭐ {{ masteredWordCount }}/{{ PRACTICE_ENTRY_COUNT }}
        </span>
      </div>
    </div>
  </aside>

  <!-- 移动端顶部状态条 -->
  <header class="duo-mobile-header">
    <div class="duo-mobile-brand">
      <span aria-hidden="true">🦉</span>
      <span>单词跟读</span>
    </div>
    <div class="duo-mobile-stats">
      <span class="duo-stat-chip duo-stat-chip--flame" title="连续学习天数">
        🔥 {{ progress.streakDays }}
      </span>
      <span class="duo-stat-chip duo-stat-chip--blue" title="总经验 XP">
        ⚡ {{ progress.xp }}
      </span>
      <span class="duo-stat-chip duo-stat-chip--gold" title="已掌握单词">
        ⭐ {{ masteredWordCount }}
      </span>
    </div>
  </header>

  <!-- 移动端底部导航栏 -->
  <nav class="duo-bottom-nav" aria-label="底部导航">
    <button
      v-for="item in NAV_ITEMS"
      :key="item.id"
      type="button"
      class="duo-bottom-btn"
      :class="{ 'duo-bottom-btn--active': activeTab === item.id }"
      @click="emit('select', item.id)"
    >
      <span class="duo-bottom-icon" aria-hidden="true">
        <svg v-if="item.icon === 'path'" viewBox="0 0 24 24" class="icon-md">
          <path fill="currentColor" d="M12 3 2 12h3v8h6v-6h2v6h6v-8h3L12 3z" />
        </svg>
        <svg v-else-if="item.icon === 'book'" viewBox="0 0 24 24" class="icon-md">
          <path
            fill="currentColor"
            d="M18 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM9 4h2v5l-1-.75L9 9V4zm9 16H6V4h1v9l3-2.25L13 13V4h5v16z"
          />
        </svg>
        <svg v-else viewBox="0 0 24 24" class="icon-md">
          <path
            fill="currentColor"
            d="M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"
          />
        </svg>
      </span>
      <span class="duo-bottom-label">{{ item.label }}</span>
    </button>
  </nav>
</template>
