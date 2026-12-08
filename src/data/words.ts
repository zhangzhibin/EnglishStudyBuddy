/**
 * 课标 2022 小学二级词汇（零基础主题排序）— 练习入口
 * 完整数据见 kebiao-2022-level2.ts / .json 与 README-kebiao.md
 */
import {
  UNITS,
  type Unit,
  type UnitWord,
  type WordEntry,
} from './kebiao-2022-level2'

export type { WordEntry, Unit, UnitWord }
export {
  UNITS,
  OFFICIAL_HEADWORD_COUNT,
  PRACTICE_ENTRY_COUNT,
} from './kebiao-2022-level2'

/** 首次进入默认单元：打招呼 */
export const DEFAULT_PRACTICE_UNIT_ID = 'greetings'

export function isValidUnitId(id: string): boolean {
  return UNITS.some((u) => u.id === id)
}

export function getUnitById(id: string): Unit | undefined {
  return UNITS.find((u) => u.id === id)
}

/** 当前单元的练习队列（仅 en/zh，供领读与跟读） */
export function getPracticeWords(unitId: string): WordEntry[] {
  const unit = getUnitById(unitId) ?? getUnitById(DEFAULT_PRACTICE_UNIT_ID)
  if (!unit) return []
  return unit.words.map(({ en, zh }) => ({ en, zh }))
}
