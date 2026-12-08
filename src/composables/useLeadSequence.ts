import type { WordEntry } from '../data/words'
import { cancelSpeech, pauseAfterBeat, speak, speakLetters } from './useTts'

/** 领读四拍：整词 → 逐字母 → 整词 → 中文 */
export type LeadBeat = 1 | 2 | 3 | 4

export interface LeadDisplay {
  beat: LeadBeat
  /** 大屏主文案（中文义等） */
  main: string
  /** 副标题说明当前拍 */
  hint: string
  /** 第二拍：当前高亮字母下标；null 表示整词展示、无单字高亮 */
  activeLetterIndex?: number | null
}

const BEAT_HINTS: Record<LeadBeat, string> = {
  1: '第 1 拍 · 听单词',
  2: '第 2 拍 · 听字母',
  3: '第 3 拍 · 再听单词',
  4: '第 4 拍 · 听意思',
}

export function beatDisplay(word: WordEntry, beat: LeadBeat, activeLetterIndex: number | null = null): LeadDisplay {
  switch (beat) {
    case 1:
    case 3:
      return { beat, main: word.en, hint: BEAT_HINTS[beat], activeLetterIndex: null }
    case 2:
      return { beat, main: word.en, hint: BEAT_HINTS[beat], activeLetterIndex }
    case 4:
      return { beat, main: word.zh, hint: BEAT_HINTS[beat], activeLetterIndex: null }
  }
}

export async function runLeadSequence(
  word: WordEntry,
  onBeat: (display: LeadDisplay) => void,
  shouldContinue?: () => boolean,
): Promise<void> {
  const cont = () => shouldContinue?.() ?? true
  if (!cont()) return
  cancelSpeech()

  onBeat(beatDisplay(word, 1))
  await speak(word.en, 'en-US', { wordKey: word.en })
  if (!cont()) return
  await pauseAfterBeat()

  onBeat(beatDisplay(word, 2, null))
  await speakLetters(
    word.en,
    (index) => {
      onBeat(beatDisplay(word, 2, index))
    },
    shouldContinue,
  )
  if (!cont()) return
  await pauseAfterBeat()

  onBeat(beatDisplay(word, 3))
  await speak(word.en, 'en-US', { wordKey: word.en })
  if (!cont()) return
  await pauseAfterBeat()

  onBeat(beatDisplay(word, 4))
  await speak(word.zh, 'zh-CN', { wordKey: word.en })
}
