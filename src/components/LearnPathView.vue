<script setup lang="ts">
import { computed, ref } from 'vue'
import { PATH_SECTIONS, type PathSection } from '../data/sections'
import { UNITS, getUnitById, type Unit } from '../data/words'
import { useUserSettings } from '../composables/useUserSettings'
import { useLearningProgress } from '../composables/useLearningProgress'
import { playTapSfx } from '../utils/duoSfx'
import BuddyMascot from './BuddyMascot.vue'

const emit = defineEmits<{
  startLesson: [unitId: string]
  startQuiz: [unitId: string]
  openUnitWords: [unitId: string]
}>()

const { draft } = useUserSettings()
const {
  progress,
  isUnitCompleted,
  isUnitCrowned,
  unitMasteredCount,
} = useLearningProgress()

const selectedUnitId = ref<string | null>(null)
const selectedUnit = computed<Unit | null>(() =>
  selectedUnitId.value ? (getUnitById(selectedUnitId.value) ?? null) : null,
)

const activeUnit = computed(() => getUnitById(draft.practiceUnitId) ?? UNITS[0]!)

/** S 型蜿蜒路径偏移表（像素） */
const CURVE_OFFSETS = [0, -56, -78, -42, 24, 72, 62, 16]

function nodeOffsetX(indexInSection: number): number {
  return CURVE_OFFSETS[indexInSection % CURVE_OFFSETS.length]!
}

function sectionCompletedCount(section: PathSection): number {
  return section.units.filter((u) => isUnitCompleted(u.id) || isUnitCrowned(u.id)).length
}

function unitProgressRatio(unit: Unit): number {
  if (unit.words.length === 0) return 0
  return Math.min(1, unitMasteredCount(unit) / unit.words.length)
}

function ringStrokeOffset(unit: Unit): number {
  const circumference = 2 * Math.PI * 41
  const ratio = isUnitCompleted(unit.id) || isUnitCrowned(unit.id) ? 1 : unitProgressRatio(unit)
  return circumference * (1 - ratio)
}

function onNodeClick(unit: Unit): void {
  playTapSfx()
  draft.practiceUnitId = unit.id
  selectedUnitId.value = unit.id
}

function closePopover(): void {
  selectedUnitId.value = null
}

function jumpToSection(sectionId: string): void {
  playTapSfx()
  const el = document.getElementById(`section-${sectionId}`)
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function launchLesson(unitId: string): void {
  playTapSfx()
  draft.practiceUnitId = unitId
  selectedUnitId.value = null
  emit('startLesson', unitId)
}

function launchQuiz(unitId: string): void {
  playTapSfx()
  draft.practiceUnitId = unitId
  selectedUnitId.value = null
  emit('startQuiz', unitId)
}

function viewWords(unitId: string): void {
  playTapSfx()
  selectedUnitId.value = null
  emit('openUnitWords', unitId)
}
</script>

<template>
  <div class="path-page">
    <!-- 顶部继续学习横幅 & 阶段速跳条 -->
    <section class="path-hero-card">
      <div class="path-hero-left">
        <BuddyMascot mood="welcome" :size="68" />
        <div class="path-hero-copy">
          <span class="path-hero-eyebrow">课标 2022 小学二级 · {{ UNITS.length }} 单元</span>
          <h1 class="path-hero-title">继续第 {{ activeUnit.order }} 单元：{{ activeUnit.title }}</h1>
          <p class="path-hero-sub">
            {{ activeUnit.words.length }} 个单词 · 已练 {{ unitMasteredCount(activeUnit) }} 词 · 今日 {{ progress.todayXp }} XP
          </p>
        </div>
      </div>
      <div class="path-hero-actions">
        <button
          type="button"
          class="btn duo-btn duo-btn--green"
          @click="launchLesson(activeUnit.id)"
        >
          🎧 开始跟读
        </button>
        <button
          type="button"
          class="btn duo-btn duo-btn--blue"
          @click="launchQuiz(activeUnit.id)"
        >
          🧩 趣味测验
        </button>
      </div>
    </section>

    <!-- 阶段快速跳转胶囊 -->
    <div class="section-jump-strip" role="navigation" aria-label="阶段快速跳转">
      <button
        v-for="sec in PATH_SECTIONS"
        :key="sec.id"
        type="button"
        class="section-jump-pill"
        :style="{
          '--pill-accent': sec.accent,
          '--pill-soft': sec.accentSoft,
        }"
        @click="jumpToSection(sec.id)"
      >
        <span>{{ sec.badgeIcon }}</span>
        <span>阶段 {{ sec.index }}</span>
      </button>
    </div>

    <!-- 6 大阶段 S 型蜿蜒学习路径 -->
    <div class="path-sections">
      <section
        v-for="section in PATH_SECTIONS"
        :id="`section-${section.id}`"
        :key="section.id"
        class="path-section"
      >
        <!-- 彩色阶段横幅 -->
        <header
          class="path-section-banner"
          :style="{
            '--sec-accent': section.accent,
            '--sec-dark': section.accentDark,
          }"
        >
          <div class="path-section-banner-main">
            <span class="path-section-kicker">
              {{ section.badgeIcon }} 第 {{ section.units[0]?.order }}–{{ section.units[section.units.length - 1]?.order }} 单元
            </span>
            <h2 class="path-section-title">{{ section.title }}</h2>
            <p class="path-section-sub">{{ section.subtitle }}</p>
          </div>
          <div class="path-section-progress">
            <strong>{{ sectionCompletedCount(section) }}/{{ section.units.length }}</strong>
            <span>已通关</span>
          </div>
        </header>

        <!-- S 型节点轨道 -->
        <div class="path-nodes-track">
          <div
            v-for="(unit, idx) in section.units"
            :key="unit.id"
            class="path-node-row"
          >
            <!-- 伴学小吉祥物点缀在每个阶段的第 3 个节点旁 -->
            <div
              v-if="idx === 2"
              class="path-side-mascot"
              :class="nodeOffsetX(idx) < 0 ? 'path-side-mascot--right' : 'path-side-mascot--left'"
              aria-hidden="true"
            >
              <BuddyMascot :mood="section.index % 2 === 0 ? 'lead' : 'welcome'" :size="86" />
            </div>

            <div
              class="path-node-anchor"
              :style="{ '--offset-x': `${nodeOffsetX(idx)}px` }"
            >
              <!-- 当前单元跳动提示气泡 -->
              <div v-if="unit.id === draft.practiceUnitId" class="path-start-callout">
                <span>开始</span>
              </div>

              <button
                type="button"
                class="path-node-btn"
                :class="{
                  'path-node-btn--active': unit.id === draft.practiceUnitId,
                  'path-node-btn--done': isUnitCompleted(unit.id) && !isUnitCrowned(unit.id),
                  'path-node-btn--crowned': isUnitCrowned(unit.id),
                }"
                :style="{
                  '--node-accent': section.accent,
                  '--node-dark': section.accentDark,
                }"
                :aria-label="`第 ${unit.order} 单元 ${unit.title}，共 ${unit.words.length} 词`"
                @click="onNodeClick(unit)"
              >
                <!-- 外圈掌握进度环 -->
                <svg class="path-node-ring" viewBox="0 0 92 92" aria-hidden="true">
                  <circle class="path-node-ring-bg" cx="46" cy="46" r="41" />
                  <circle
                    class="path-node-ring-fill"
                    cx="46"
                    cy="46"
                    r="41"
                    :stroke-dasharray="2 * Math.PI * 41"
                    :stroke-dashoffset="ringStrokeOffset(unit)"
                  />
                </svg>

                <!-- 节点中心图标 -->
                <span class="path-node-face">
                  <span v-if="isUnitCrowned(unit.id)" class="path-node-crown" title="测验已获皇冠">👑</span>
                  <svg
                    v-else-if="isUnitCompleted(unit.id)"
                    viewBox="0 0 24 24"
                    class="path-node-star"
                    aria-hidden="true"
                  >
                    <path
                      fill="currentColor"
                      d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"
                    />
                  </svg>
                  <span v-else class="path-node-order">{{ unit.order }}</span>
                </span>
              </button>

              <!-- 节点标题标签 -->
              <div class="path-node-caption">
                <span class="path-node-name">{{ unit.title }}</span>
                <span class="path-node-meta">
                  {{ unitMasteredCount(unit) }}/{{ unit.words.length }} 词
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- 点击关卡节点弹出的单元任务卡片 -->
    <div v-if="selectedUnit" class="unit-modal-root" role="presentation">
      <button
        type="button"
        class="wordlist-sheet-backdrop"
        aria-label="关闭单元卡片"
        @click="closePopover"
      />
      <div
        class="unit-modal-card"
        role="dialog"
        aria-modal="true"
        :aria-label="`第 ${selectedUnit.order} 单元 ${selectedUnit.title}`"
      >
        <div class="sheet-handle" aria-hidden="true" />
        <div class="unit-modal-head">
          <div>
            <div class="unit-modal-badges">
              <span class="unit-modal-order">第 {{ selectedUnit.order }} 单元</span>
              <span v-if="isUnitCompleted(selectedUnit.id)" class="unit-modal-status unit-modal-status--green">
                ✓ 已跟读通关
              </span>
              <span v-if="isUnitCrowned(selectedUnit.id)" class="unit-modal-status unit-modal-status--gold">
                👑 测验满星
              </span>
            </div>
            <h3 class="unit-modal-title">{{ selectedUnit.title }}</h3>
            <p class="unit-modal-desc">
              共 {{ selectedUnit.words.length }} 个课标词 · 已掌握 {{ unitMasteredCount(selectedUnit) }} 个
            </p>
          </div>
          <button
            type="button"
            class="wordlist-sheet-close"
            aria-label="关闭"
            @click="closePopover"
          >
            <svg viewBox="0 0 24 24" class="icon-sm" aria-hidden="true">
              <path
                fill="currentColor"
                d="M18.3 5.71a1 1 0 0 0-1.41 0L12 10.59 7.11 5.7A1 1 0 1 0 5.7 7.11L10.59 12 5.7 16.89a1 1 0 1 0 1.41 1.41L12 13.41l4.89 4.89a1 1 0 0 0 1.41-1.41L13.41 12l4.89-4.89a1 1 0 0 0 0-1.4z"
              />
            </svg>
          </button>
        </div>

        <!-- 预览前 6 个词 -->
        <div class="unit-preview-chips">
          <span
            v-for="w in selectedUnit.words.slice(0, 6)"
            :key="w.en"
            class="unit-preview-chip"
          >
            {{ w.en }}
          </span>
          <span v-if="selectedUnit.words.length > 6" class="unit-preview-chip unit-preview-chip--more">
            +{{ selectedUnit.words.length - 6 }} 词
          </span>
        </div>

        <div class="unit-modal-actions">
          <button
            type="button"
            class="btn duo-btn duo-btn--green"
            @click="launchLesson(selectedUnit.id)"
          >
            🎧 四拍领读 + 跟读课（+{{ selectedUnit.words.length * 10 + 30 }} XP）
          </button>
          <button
            type="button"
            class="btn duo-btn duo-btn--blue"
            @click="launchQuiz(selectedUnit.id)"
          >
            🧩 趣味巩固测验（听音选义 &amp; 拼词）
          </button>
          <button
            type="button"
            class="btn duo-btn duo-btn--outline"
            @click="viewWords(selectedUnit.id)"
          >
            📖 查看本单元词表与点读
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
