import type { Semester } from '../constants'

export const pad2 = (n: number) => (n < 10 ? '0' + n : '' + n)

/** 解析 YYYY-MM-DD 为本地时间 Date（避免 new Date(string) 的 UTC 偏移） */
export function parseYmd(s: string): Date {
  const parts = (s || '').split('-')
  const y = Number(parts[0])
  const m = Number(parts[1])
  const d = Number(parts[2])
  if (isNaN(y) || isNaN(m) || isNaN(d)) return new Date()
  return new Date(y, m - 1, d)
}

export function fmtYmd(d: Date): string {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d.getTime())
  x.setDate(x.getDate() + n)
  return x
}

export function dayDiff(a: Date, b: Date): number {
  const da = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()
  const db = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime()
  return Math.round((da - db) / 86400000)
}

/** 每周起始日对应的星期数字：weekStart=1 → 周一(1)，0 → 周日(7) */
export function weekStartDay(weekStart: number): number {
  return weekStart === 0 ? 7 : 1
}

/** 把 1-7 的星期几映射为 0-6 的列序（以 weekStart 为第 0 列） */
export function weekdayOrder(day: number, weekStart: number): number {
  return (day - weekStartDay(weekStart) + 7) % 7
}

/** 列序反查星期几（1-7） */
export function dayOfOrder(order: number, weekStart: number): number {
  return ((weekStartDay(weekStart) - 1 + order) % 7) + 1
}

export function clampWeek(w: number, total: number): number {
  if (isNaN(w)) return 1
  const t = total > 0 ? total : 20
  return Math.min(Math.max(1, Math.round(w)), t)
}

/** 由开学日期自动计算的当前周（无手动校正） */
export function autoWeekOf(semester: Semester): number {
  const start = parseYmd(semester.startDate)
  const diff = dayDiff(new Date(), start)
  return clampWeek(Math.floor(diff / 7) + 1, semester.totalWeeks)
}

/** 当前周（含手动校正偏移） */
export function currentWeekOf(semester: Semester, offset: number): number {
  return clampWeek(autoWeekOf(semester) + (offset || 0), semester.totalWeeks)
}

/** 第 week 周的 7 天日期，按 weekStart 顺序排列（第 0 项为每周起始日） */
export function datesOfWeek(semester: Semester, week: number): Date[] {
  const start = parseYmd(semester.startDate)
  const base = addDays(start, (clampWeek(week, semester.totalWeeks) - 1) * 7)
  const out: Date[] = []
  for (let i = 0; i < 7; i++) out.push(addDays(base, i))
  return out
}

export function timePlus(hm: string, delta: number): string {
  const parts = (hm || '08:00').split(':')
  let total = Number(parts[0]) * 60 + Number(parts[1]) + delta
  total = ((total % 1440) + 1440) % 1440
  const h = Math.floor(total / 60)
  const m = total % 60
  return pad2(h) + ':' + pad2(m)
}
