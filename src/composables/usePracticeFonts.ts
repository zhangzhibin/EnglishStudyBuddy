import { watchEffect } from 'vue'
import {
  DEFAULT_CHINESE_FONT_ID,
  chineseFontCssFamily,
  type ChineseFontId,
} from '../config/chineseFonts'
import {
  DEFAULT_ENGLISH_FONT_ID,
  englishFontCssFamily,
  type EnglishFontId,
} from '../config/englishFonts'
import { useUserSettings } from './useUserSettings'

/** 中英文印刷体 CSS 变量（练习英文 / 界面与释义中文） */
export function initPracticeFonts(): void {
  const { draft } = useUserSettings()
  watchEffect(() => {
    const enId = (draft.englishFontId || DEFAULT_ENGLISH_FONT_ID) as EnglishFontId
    const zhId = (draft.chineseFontId || DEFAULT_CHINESE_FONT_ID) as ChineseFontId
    document.documentElement.style.setProperty('--english-practice-font', englishFontCssFamily(enId))
    document.documentElement.style.setProperty('--chinese-ui-font', chineseFontCssFamily(zhId))
  })
}
