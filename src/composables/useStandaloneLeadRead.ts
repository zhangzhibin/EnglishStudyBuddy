import { ref } from 'vue'
import type { WordEntry } from '../data/words'
import { useLeadSession } from './useLeadSession'

/**
 * 单词表点读弹窗状态封装（复用可中止的 useLeadSession）
 */
export function useStandaloneLeadRead() {
  const overlayOpen = ref(false)
  const word = ref<WordEntry | null>(null)
  const { leading, leadDisplay, play: runSession, abort } = useLeadSession()

  function dismiss() {
    abort()
    overlayOpen.value = false
    word.value = null
  }

  async function play(entry: WordEntry) {
    word.value = entry
    overlayOpen.value = true
    await runSession(entry, {
      onFinished: () => {
        leadDisplay.value = null
      },
    })
  }

  async function replay() {
    if (!word.value) return
    await play(word.value)
  }

  return {
    overlayOpen,
    leading,
    word,
    leadDisplay,
    play,
    dismiss,
    replay,
  }
}
