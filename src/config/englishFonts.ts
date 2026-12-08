/** 练习屏英文字体（本地 @fontsource，SIL OFL） */
export type EnglishFontId = 'literata' | 'source-serif-4' | 'libre-baskerville' | 'system'

export const DEFAULT_ENGLISH_FONT_ID: EnglishFontId = 'literata'

export interface EnglishFontOption {
  id: EnglishFontId
  /** 设置里显示的名称 */
  label: string
  cssFamily: string
}

export const ENGLISH_FONT_OPTIONS: readonly EnglishFontOption[] = [
  {
    id: 'literata',
    label: '课本印刷体（Literata，推荐）',
    cssFamily: "'Literata', 'Times New Roman', Times, serif",
  },
  {
    id: 'source-serif-4',
    label: '教材衬线（Source Serif 4）',
    cssFamily: "'Source Serif 4', 'Times New Roman', Times, serif",
  },
  {
    id: 'libre-baskerville',
    label: '经典印刷（Libre Baskerville）',
    cssFamily: "'Libre Baskerville', Georgia, 'Times New Roman', serif",
  },
  {
    id: 'system',
    label: '跟界面一样（无衬线）',
    cssFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
] as const

export function isValidEnglishFontId(id: string): id is EnglishFontId {
  return ENGLISH_FONT_OPTIONS.some((o) => o.id === id)
}

export function englishFontCssFamily(id: EnglishFontId): string {
  return ENGLISH_FONT_OPTIONS.find((o) => o.id === id)?.cssFamily ?? ENGLISH_FONT_OPTIONS[0].cssFamily
}
