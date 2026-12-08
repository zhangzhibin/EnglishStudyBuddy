import { ref } from 'vue'
import type { WordEntry } from '../data/words'
import { runLeadSequence, type LeadDisplay } from './useLeadSequence'
import { cancelSpeech, unlockSpeech } from './useTts'

/**
 * 可随时安全中止的四拍领读会话控制器（用于主课室与单词表点读）
 */
export function useLeadSession() {
  const leading = ref(false)
  const leadDisplay = ref<LeadDisplay | null>(null)

  let sessionId = 0

  function abort(): void {
    sessionId += 1
    leading.value = false
    leadDisplay.value = null
    cancelSpeech()
  }

  async function play(
    word: WordEntry,
    options?: {
      unlock?: boolean
      onFinished?: () => void
    },
  ): Promise<boolean> {
    abort()
    const id = sessionId
    leading.value = true
    leadDisplay.value = null

    if (options?.unlock !== false) {
      await unlockSpeech()
      if (id !== sessionId) return false
    }

    try {
      await runLeadSequence(
        word,
        (display) => {
          if (id === sessionId) leadDisplay.value = display
        },
        () => id === sessionId,
      )
      if (id !== sessionId) return false
      options?.onFinished?.()
      return true
    } catch (err) {
      console.error('四拍领读异常', err)
      if (id !== sessionId) return false
      options?.onFinished?.()
      return false
    } finally {
      if (id === sessionId) {
        leading.value = false
      }
    }
  }

  return {
    leading,
    leadDisplay,
    play,
    abort,
  }
}
