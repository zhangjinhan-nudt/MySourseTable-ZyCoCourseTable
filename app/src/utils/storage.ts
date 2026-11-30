import Taro from '@tarojs/taro'

import { COURSES, PERIOD_TIMES, THEMES } from '../constants'
import type { AppSettings, BgMode, Course, Semester } from '../constants'
import { addDays, fmtYmd } from './date'
import { createDeferredCommit } from './deferredCommit'
import { cleanupUnusedBackgrounds } from './background'
import { installBundledTimetable } from './bundledImport'

const VERSION = 2

const KEYS = {
  semesters: 'mct:semesters',
  courses: 'mct:courses',
  settings: 'mct:settings',
  background: 'mct:background',
  currentSemesterId: 'mct:currentSemesterId',
  version: 'mct:version'
}

export interface StoredState {
  semesters: Semester[]
  courses: Course[]
  settings: AppSettings
  currentSemesterId: string
}

export function defaultSettings(): AppSettings {
  return {
    themeKey: 'qingdai',
    cardAlpha: 1,
    rowH: 64,
    cornerRadius: 14,
    showSat: true,
    showSun: true,
    showNonCurrentWeek: true,
    simpleMode: false,
    seasonFx: true,
    bgMode: 'default',
    bgUrl: null,
    weekOffset: 0,
    lastLightTheme: 'qingdai',
    appliedImports: []
  }
}

function seedSemester(): Semester {
  const now = new Date()
  const offset = (now.getDay() + 6) % 7 // 本周一已经过去的天数
  const monday = addDays(now, -offset)
  const start = addDays(monday, -49) // 7 周前 → 当前恰好第 8 周
  const isAutumn = now.getMonth() >= 7
  return {
    id: 'sem_default',
    name: now.getFullYear() + '年' + (isAutumn ? '秋季' : '春季') + '学期',
    startDate: fmtYmd(start),
    totalWeeks: 20,
    periodsPerDay: PERIOD_TIMES.length,
    periodTimes: PERIOD_TIMES.map(p => ({ start: p.start, end: p.end })),
    weekStart: 1,
    holidays: [],
    createdAt: new Date().toISOString()
  }
}

function seedCourses(semesterId: string): Course[] {
  return COURSES.map(c => ({
    ...c,
    semesterId,
    slots: [{ day: c.day, start: c.start, end: c.end }]
  }))
}

function sanitizeSettings(raw: unknown): AppSettings {
  const d = defaultSettings()
  if (!raw || typeof raw !== 'object') return d
  const o = raw as Record<string, unknown>
  const num = (v: unknown, fb: number) => (typeof v === 'number' && !isNaN(v) ? v : fb)
  const bool = (v: unknown, fb: boolean) => (typeof v === 'boolean' ? v : fb)
  const themeKey = typeof o.themeKey === 'string' && THEMES[o.themeKey] ? o.themeKey : d.themeKey
  const bgMode: BgMode =
    o.bgMode === 'gradient' || o.bgMode === 'image' || o.bgMode === 'default' ? o.bgMode : d.bgMode
  const rowH = num(o.rowH, d.rowH)
  return {
    themeKey,
    cardAlpha: Math.min(1, Math.max(0.3, num(o.cardAlpha, d.cardAlpha))),
    rowH: rowH === 52 || rowH === 80 ? rowH : 64,
    cornerRadius: Math.min(24, Math.max(4, num(o.cornerRadius, d.cornerRadius))),
    showSat: bool(o.showSat, d.showSat),
    showSun: bool(o.showSun, d.showSun),
    showNonCurrentWeek: bool(o.showNonCurrentWeek, d.showNonCurrentWeek),
    simpleMode: bool(o.simpleMode, d.simpleMode),
    seasonFx: bool(o.seasonFx, d.seasonFx),
    bgMode,
    bgUrl: typeof o.bgUrl === 'string' && o.bgUrl ? o.bgUrl : null,
    weekOffset: Math.round(num(o.weekOffset, d.weekOffset)),
    lastLightTheme:
      typeof o.lastLightTheme === 'string' && THEMES[o.lastLightTheme] && !THEMES[o.lastLightTheme].dark
        ? o.lastLightTheme
        : d.lastLightTheme,
    appliedImports: Array.isArray(o.appliedImports) ? o.appliedImports.filter((value): value is string => typeof value === 'string') : []
  }
}

function sanitizeSemester(raw: Semester, fallback: Semester): Semester {
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : fallback.id,
    name: typeof raw.name === 'string' && raw.name ? raw.name : fallback.name,
    startDate: typeof raw.startDate === 'string' && raw.startDate ? raw.startDate : fallback.startDate,
    totalWeeks:
      typeof raw.totalWeeks === 'number' && raw.totalWeeks >= 1 ? raw.totalWeeks : fallback.totalWeeks,
    periodsPerDay:
      typeof raw.periodsPerDay === 'number' && raw.periodsPerDay >= 1
        ? raw.periodsPerDay
        : fallback.periodsPerDay,
    periodTimes:
      Array.isArray(raw.periodTimes) && raw.periodTimes.length
        ? raw.periodTimes
        : fallback.periodTimes,
    weekStart: raw.weekStart === 0 ? 0 : 1,
    holidays: Array.isArray(raw.holidays) ? raw.holidays : [],
    createdAt: raw.createdAt || new Date().toISOString()
  }
}

function read<T>(key: string): T | null {
  try {
    const v = Taro.getStorageSync(key)
    if (v === '' || v === null || v === undefined) return null
    return v as T
  } catch (e) {
    return null
  }
}

export function loadState(): StoredState {
  const seeded = seedSemester()
  let semesters: Semester[] = []
  let courses: Course[] = []
  const storedSemesters = read<Semester[]>(KEYS.semesters)
  if (Array.isArray(storedSemesters) && storedSemesters.length) {
    semesters = storedSemesters.map(s => sanitizeSemester(s, seeded))
  } else {
    semesters = [seeded]
    courses = seedCourses(seeded.id)
  }

  const storedCourses = read<Course[]>(KEYS.courses)
  if (Array.isArray(storedCourses)) {
    courses = storedCourses
      .filter(c => c && typeof c === 'object' && c.id !== undefined)
      .map(c => ({
        ...c,
        semesterId: c.semesterId || semesters[0].id,
        slots:
          Array.isArray(c.slots) && c.slots.length
            ? c.slots
            : [{ day: c.day, start: c.start, end: c.end }]
      }))
  }

  const settings = sanitizeSettings(read<unknown>(KEYS.settings))
  // 兼容旧版内嵌图片；新版独立保存，调色/调透明度不再反复序列化整张图片。
  const background = read<{ url: string | null }>(KEYS.background)
  if (background && (background.url === null || typeof background.url === 'string')) settings.bgUrl = background.url

  let currentSemesterId = read<string>(KEYS.currentSemesterId)
  if (typeof currentSemesterId !== 'string' || !semesters.some(s => s.id === currentSemesterId)) {
    currentSemesterId = semesters[0].id
  }

  return installBundledTimetable({ semesters, courses, settings, currentSemesterId }, !storedSemesters && !storedCourses)
}

const saved = new Map<string, unknown>()
const commit = createDeferredCommit<StoredState>(state => {
  const write = (key: string, value: unknown, identity = value) => {
    if (saved.has(key) && saved.get(key) === identity) return
    Taro.setStorageSync(key, value)
    saved.set(key, identity)
  }
  write(KEYS.background, { url: state.settings.bgUrl }, state.settings.bgUrl)
  write(KEYS.semesters, state.semesters)
  write(KEYS.courses, state.courses)
  write(KEYS.settings, { ...state.settings, bgUrl: null }, state.settings)
  write(KEYS.currentSemesterId, state.currentSemesterId)
  write(KEYS.version, VERSION)
  cleanupUnusedBackgrounds(state.settings.bgUrl)
})

/** UI 先更新，只合并并写回发生变化的数据。 */
export const saveState = (state: StoredState) => commit.queue(state)
/** 后台、关闭网页、Provider 卸载时提交最后一次修改。 */
export const flushState = () => commit.flush()
