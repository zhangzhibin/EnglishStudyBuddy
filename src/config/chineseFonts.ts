/** 中文印刷体（@fontsource 简体子集，各约 1.5MB/字重） */
export type ChineseFontId = 'noto-serif-sc' | 'noto-sans-sc' | 'system'

export const DEFAULT_CHINESE_FONT_ID: ChineseFontId = 'noto-serif-sc'

export interface ChineseFontOption {
  id: ChineseFontId
  label: string
  cssFamily: string
}

export const CHINESE_FONT_OPTIONS: readonly ChineseFontOption[] = [
  {
    id: 'noto-serif-sc',
    label: '课本宋体（思源宋体简体，推荐）',
    cssFamily: "'Noto Serif SC', 'Songti SC', 'SimSun', serif",
  },
  {
    id: 'noto-sans-sc',
    label: '清晰黑体（思源黑体简体）',
    cssFamily: "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
  },
  {
    id: 'system',
    label: '系统默认（无衬线，不推荐）',
    cssFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'PingFang SC', 'Microsoft YaHei', sans-serif",
  },
] as const

export function isValidChineseFontId(id: string): id is ChineseFontId {
  return CHINESE_FONT_OPTIONS.some((o) => o.id === id)
}

export function chineseFontCssFamily(id: ChineseFontId): string {
  return CHINESE_FONT_OPTIONS.find((o) => o.id === id)?.cssFamily ?? CHINESE_FONT_OPTIONS[0].cssFamily
}
