import type { Course, CourseTimeSlot, Semester } from '../constants'
import { datesOfWeek, dayDiff, fmtYmd, parseYmd } from './date'

export interface SlotItem {
  course: Course
  slot: CourseTimeSlot
  off: boolean // 非本周课程（半透明展示）
}

export interface LaidSlot extends SlotItem {
  lane: number
  lanes: number
  cluster: number
}

/** 课程时段展开：优先使用 slots，旧数据回落到 day/start/end */
export function expandCourse(course: Course): CourseTimeSlot[] {
  const defaults: CourseTimeSlot = {
    day: course.day, start: course.start, end: course.end,
    dates: course.dates, startTime: course.startTime, endTime: course.endTime,
    teacher: course.teacher, room: course.room
  }
  // 展开后的时段显式保留 undefined，防止当前课次的时间被再次继承到其它时段。
  if (course.slots && course.slots.length) return course.slots.map(slot => ({ ...defaults, ...slot }))
  return [defaults]
}

export function hasExactDates(course: Course, slot: CourseTimeSlot): boolean {
  return slot.dates !== undefined || course.dates !== undefined
}

/** 当前课次覆盖仅用于显示；编辑课程仍应按 id 取回原始课程。 */
export function resolveSlotCourse(course: Course, slot: CourseTimeSlot): Course {
  return {
    ...course, ...slot,
    slots: expandCourse(course),
    dates: course.dates,
    teacher: slot.teacher === undefined ? course.teacher : slot.teacher,
    room: slot.room === undefined ? course.room : slot.room
  }
}

export function clockMinutes(value: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5))
}

export function slotClock(slot: CourseTimeSlot, semester: Semester): { start: string; end: string; known: boolean } {
  const first = semester.periodTimes[slot.start - 1]
  const last = semester.periodTimes[slot.end - 1]
  const startValue = slot.startTime === undefined ? (first ? first.start : '') : slot.startTime
  const endValue = slot.endTime === undefined ? (last ? last.end : '') : slot.endTime
  const start = clockMinutes(startValue)
  const end = clockMinutes(endValue)
  return { start: start === null ? '' : startValue, end: end === null ? '' : endValue, known: start !== null && end !== null && end > start }
}

export function slotTimeLabel(slot: CourseTimeSlot, semester: Semester): string {
  const time = slotClock(slot, semester)
  return time.known ? time.start + '–' + time.end : '第' + slot.start + '–' + slot.end + '节 · 时间待补充'
}

function dateContext(value: Date | string, semester: Semester) {
  const date = typeof value === 'string' ? parseYmd(value) : value
  const offset = dayDiff(date, parseYmd(semester.startDate))
  return { date: fmtYmd(date), day: date.getDay() || 7, week: Math.floor(offset / 7) + 1,
    active: offset >= 0 && offset < semester.totalWeeks * 7 && semester.holidays.indexOf(fmtYmd(date)) < 0 }
}

/** 精确日期优先于单双周，假日和学期边界对所有页面保持一致。 */
export function courseSlotsOnDate(course: Course, date: Date | string, semester: Semester, legacyWeek?: number): SlotItem[] {
  const context = dateContext(date, semester)
  if (!context.active) return []
  const week = legacyWeek === undefined ? context.week : legacyWeek
  return expandCourse(course).filter(slot => {
    const dates = slot.dates === undefined ? course.dates : slot.dates
    if (dates !== undefined) return dates.indexOf(context.date) >= 0
    return slot.day === context.day && (course.parity === 'all' || week % 2 === 1)
  }).map(slot => {
    const occurrence = { ...slot, day: context.day }
    return { course: resolveSlotCourse(course, occurrence), slot: occurrence, off: false }
  })
}

/** 仅旧版周期课程可显示为非本周课程，导入的历史教学阶段永不叠加。 */
export function courseSlotsForWeek(courses: Course[], semester: Semester, week: number, showNonCurrentWeek = false): SlotItem[] {
  const result: SlotItem[] = []
  datesOfWeek(semester, week).forEach(date => {
    const context = dateContext(date, semester)
    if (!context.active) return
    courses.forEach(course => {
      result.push(...courseSlotsOnDate(course, date, semester, week))
      if (!showNonCurrentWeek || course.importedFrom || course.parity === 'all' || week % 2 === 1) return
      expandCourse(course).filter(slot => !hasExactDates(course, slot) && slot.day === context.day).forEach(slot => {
        result.push({ course: resolveSlotCourse(course, slot), slot, off: true })
      })
    })
  })
  return result
}

export function summarizeCredits(courses: Course[]): { credits: number; pending: number; confirmed: number } {
  return courses.reduce((summary, course) => {
    if (course.creditPending) summary.pending += 1
    else { summary.credits += Number(course.credit) || 0; summary.confirmed += 1 }
    return summary
  }, { credits: 0, pending: 0, confirmed: 0 })
}

/**
 * 同一列内的重叠检测与分栏：
 * 相互重叠的课组成一个 cluster，cluster 内按顺序分配 lane，
 * 每门课的宽度 = 列宽 / cluster 的最大 lane 数，保证互不遮挡。
 */
export function layoutSlots(items: SlotItem[]): LaidSlot[] {
  const sorted = items
    .slice()
    .sort(
      (a, b) =>
        a.slot.start - b.slot.start ||
        a.slot.end - b.slot.end ||
        a.course.id - b.course.id
    )

  const result: LaidSlot[] = []
  let clusterIndex = 0

  const assign = (cluster: SlotItem[]) => {
    const laneEnds: number[] = []
    const assigned: { item: SlotItem; lane: number }[] = []
    cluster.forEach(it => {
      let lane = -1
      for (let i = 0; i < laneEnds.length; i++) {
        if (laneEnds[i] < it.slot.start) {
          lane = i
          break
        }
      }
      if (lane === -1) {
        lane = laneEnds.length
        laneEnds.push(it.slot.end)
      } else {
        laneEnds[lane] = it.slot.end
      }
      assigned.push({ item: it, lane })
    })
    const lanes = laneEnds.length || 1
    assigned.forEach(a => {
      result.push({ ...a.item, lane: a.lane, lanes, cluster: clusterIndex })
    })
    clusterIndex += 1
  }

  let cluster: SlotItem[] = []
  let clusterEnd = 0
  sorted.forEach(it => {
    if (!cluster.length) {
      cluster.push(it)
      clusterEnd = it.slot.end
      return
    }
    if (it.slot.start <= clusterEnd) {
      cluster.push(it)
      clusterEnd = Math.max(clusterEnd, it.slot.end)
    } else {
      assign(cluster)
      cluster = [it]
      clusterEnd = it.slot.end
    }
  })
  if (cluster.length) assign(cluster)

  return result
}
