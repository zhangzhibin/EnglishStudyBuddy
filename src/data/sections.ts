import { UNITS, type Unit } from './words'

export interface PathSection {
  id: string
  index: number
  title: string
  subtitle: string
  accent: string
  accentDark: string
  accentSoft: string
  badgeIcon: string
  units: Unit[]
}

interface SectionSpec {
  id: string
  title: string
  subtitle: string
  accent: string
  accentDark: string
  accentSoft: string
  badgeIcon: string
  minOrder: number
  maxOrder: number
}

const SECTION_SPECS: SectionSpec[] = [
  {
    id: 'starter',
    title: '第 1 阶段 · 启蒙起步',
    subtitle: '打招呼、代词、数字、颜色与家人',
    accent: '#58CC02',
    accentDark: '#46A302',
    accentSoft: '#D7FFB8',
    badgeIcon: '🌱',
    minOrder: 1,
    maxOrder: 7,
  },
  {
    id: 'daily',
    title: '第 2 阶段 · 日常世界',
    subtitle: '小动物、美食水果、身体、衣物与家',
    accent: '#1CB0F6',
    accentDark: '#1899D6',
    accentSoft: '#DDF4FF',
    badgeIcon: '🐾',
    minOrder: 8,
    maxOrder: 14,
  },
  {
    id: 'time-numbers',
    title: '第 3 阶段 · 时间与自然',
    subtitle: '星期月份、序数大数、时间与四季天气',
    accent: '#A560E8',
    accentDark: '#8540C8',
    accentSoft: '#F3E5FF',
    badgeIcon: '🌈',
    minOrder: 15,
    maxOrder: 22,
  },
  {
    id: 'school-action',
    title: '第 4 阶段 · 校园与行动',
    subtitle: '校园生活、运动艺术、出行与常用动作',
    accent: '#FF9600',
    accentDark: '#D97B00',
    accentSoft: '#FFF0D6',
    badgeIcon: '🚀',
    minOrder: 23,
    maxOrder: 29,
  },
  {
    id: 'describe',
    title: '第 5 阶段 · 表达与描写',
    subtitle: '外貌心情、提问词、指示与介副词',
    accent: '#FF4B4B',
    accentDark: '#D93434',
    accentSoft: '#FFDFE0',
    badgeIcon: '💬',
    minOrder: 30,
    maxOrder: 37,
  },
  {
    id: 'explore',
    title: '第 6 阶段 · 进阶拓展',
    subtitle: '职业、自然、玩具信息与更多动作',
    accent: '#00CD9C',
    accentDark: '#00A37C',
    accentSoft: '#D5FAF0',
    badgeIcon: '🏆',
    minOrder: 38,
    maxOrder: 99,
  },
]

export const PATH_SECTIONS: PathSection[] = SECTION_SPECS.map((spec, idx) => ({
  id: spec.id,
  index: idx + 1,
  title: spec.title,
  subtitle: spec.subtitle,
  accent: spec.accent,
  accentDark: spec.accentDark,
  accentSoft: spec.accentSoft,
  badgeIcon: spec.badgeIcon,
  units: UNITS.filter((u) => u.order >= spec.minOrder && u.order <= spec.maxOrder),
}))

export function getSectionForUnit(unitId: string): PathSection {
  return (
    PATH_SECTIONS.find((s) => s.units.some((u) => u.id === unitId)) ?? PATH_SECTIONS[0]!
  )
}
