<script setup lang="ts">
export type MascotMood = 'welcome' | 'lead' | 'shadow' | 'listening' | 'success' | 'retry' | 'done'

withDefaults(
  defineProps<{
    mood?: MascotMood
    size?: number
  }>(),
  {
    mood: 'welcome',
    size: 76,
  },
)
</script>

<template>
  <div
    class="duo-mascot"
    :class="`duo-mascot--${mood}`"
    :style="{ width: `${size}px`, height: `${size}px` }"
    aria-hidden="true"
  >
    <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" class="duo-mascot-svg">
      <!-- 底部柔和投影 -->
      <ellipse cx="60" cy="111" rx="34" ry="6" fill="#E5E5E5" />

      <!-- 小翅膀（左/右） -->
      <path
        class="mascot-wing mascot-wing--left"
        d="M23 64C12 67 9 80 18 87C24 91 31 85 33 77L23 64Z"
        fill="#46A302"
      />
      <path
        class="mascot-wing mascot-wing--right"
        d="M97 64C108 67 111 80 102 87C96 91 89 85 87 77L97 64Z"
        fill="#46A302"
      />

      <!-- 身体 -->
      <rect x="24" y="24" width="72" height="80" rx="36" fill="#58CC02" />
      <!-- 头顶小羽毛 -->
      <path d="M51 25C51 15 58 10 61 18C65 11 72 15 69 25H51Z" fill="#58CC02" />
      <!-- 小耳羽 -->
      <path d="M29 34L22 20L39 27L29 34Z" fill="#58CC02" />
      <path d="M91 34L98 20L81 27L91 34Z" fill="#58CC02" />

      <!-- 肚子浅绿色圆斑 -->
      <ellipse cx="60" cy="83" rx="22" ry="16" fill="#89E219" />
      <!-- 肚子羽毛纹理 -->
      <path d="M50 81Q54 85 58 81" stroke="#58CC02" stroke-width="2.5" stroke-linecap="round" />
      <path d="M62 81Q66 85 70 81" stroke="#58CC02" stroke-width="2.5" stroke-linecap="round" />
      <path d="M56 89Q60 93 64 89" stroke="#58CC02" stroke-width="2.5" stroke-linecap="round" />

      <!-- 小脚丫 -->
      <ellipse cx="46" cy="104" rx="8" ry="4.5" fill="#FF9600" />
      <ellipse cx="74" cy="104" rx="8" ry="4.5" fill="#FF9600" />

      <!-- 大眼眶 -->
      <circle cx="44" cy="52" r="16" fill="#FFFFFF" />
      <circle cx="76" cy="52" r="16" fill="#FFFFFF" />

      <!-- 表情：欢呼/完成时弯弯笑眼 -->
      <template v-if="mood === 'success' || mood === 'done'">
        <path
          d="M36 53C38.5 46 49.5 46 52 53"
          stroke="#2B2B2B"
          stroke-width="4.5"
          stroke-linecap="round"
        />
        <path
          d="M68 53C70.5 46 81.5 46 84 53"
          stroke="#2B2B2B"
          stroke-width="4.5"
          stroke-linecap="round"
        />
        <!-- 红晕 -->
        <ellipse cx="32" cy="63" rx="5.5" ry="3.2" fill="#FF9E9E" opacity="0.75" />
        <ellipse cx="88" cy="63" rx="5.5" ry="3.2" fill="#FF9E9E" opacity="0.75" />
      </template>

      <!-- 表情：其他状态的炯炯大眼 -->
      <template v-else>
        <circle :cx="mood === 'listening' ? 46 : 45" cy="52" r="8.2" fill="#2B2B2B" />
        <circle :cx="mood === 'listening' ? 78 : 75" cy="52" r="8.2" fill="#2B2B2B" />
        <circle :cx="mood === 'listening' ? 49 : 48" cy="48.5" r="3" fill="#FFFFFF" />
        <circle :cx="mood === 'listening' ? 81 : 78" cy="48.5" r="3" fill="#FFFFFF" />
        <circle cx="42" cy="55.5" r="1.4" fill="#FFFFFF" />
        <circle cx="72" cy="55.5" r="1.4" fill="#FFFFFF" />
        <!-- 鼓励状态小汗滴/微笑腮红 -->
        <ellipse
          v-if="mood === 'welcome' || mood === 'lead'"
          cx="31"
          cy="63"
          rx="4.5"
          ry="2.6"
          fill="#FF9E9E"
          opacity="0.55"
        />
        <ellipse
          v-if="mood === 'welcome' || mood === 'lead'"
          cx="89"
          cy="63"
          rx="4.5"
          ry="2.6"
          fill="#FF9E9E"
          opacity="0.55"
        />
      </template>

      <!-- 小橙嘴 -->
      <path
        v-if="mood === 'lead' || mood === 'success' || mood === 'done'"
        d="M53 62C56 59 64 59 67 62L60 72L53 62Z"
        fill="#FF9600"
      />
      <path
        v-else
        d="M54 61C57 59 63 59 66 61L60 69L54 61Z"
        fill="#FFC800"
      />

      <!-- 领读态：小音符 -->
      <g v-if="mood === 'lead'" class="mascot-badge">
        <circle cx="103" cy="28" r="12" fill="#1CB0F6" />
        <path
          d="M101 33V24L108 22V31"
          stroke="#FFFFFF"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle cx="99" cy="33" r="2.2" fill="#FFFFFF" />
        <circle cx="106" cy="31" r="2.2" fill="#FFFFFF" />
      </g>

      <!-- 聆听态：声波气泡 -->
      <g v-if="mood === 'listening'" class="mascot-badge">
        <circle cx="103" cy="28" r="12" fill="#1CB0F6" />
        <path d="M98 28H98.01M103 24V32M108 26V30" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" />
      </g>

      <!-- 过关/胜利态：金色星星 -->
      <g v-if="mood === 'success' || mood === 'done'" class="mascot-badge">
        <path
          d="M102 14L105 21L112 22L107 27L108 34L102 30.5L96 34L97 27L92 22L99 21L102 14Z"
          fill="#FFC800"
          stroke="#E5A900"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
      </g>
    </svg>
  </div>
</template>
