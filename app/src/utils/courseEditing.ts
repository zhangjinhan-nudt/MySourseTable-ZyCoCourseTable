import type { Course, CourseTimeSlot, Semester } from '../constants'

export interface CourseEditDraft {
  name: string
  teacher: string
  room: string
  credit: string
  category: string
  colorIdx: number
  note: string
  day: number
  start: number
  end: number
  parity: 'all' | 'odd'
}

export function isDateBasedCourse(course: Course | null | undefined): boolean {
  return !!course && (!!course.importedFrom || Array.isArray(course.dates) || !!(course.slots && course.slots.some(slot => Array.isArray(slot.dates))))
}

export function slotDatesLabel(slot: CourseTimeSlot): string {
  const dates = Array.from(new Set(slot.dates || [])).sort()
  if (!dates.length) return '未列出上课日期'
  if (dates.length === 1) return dates[0] + ' · 1 次'
  return dates[0] + ' 至 ' + dates[dates.length - 1] + ' · ' + dates.length + ' 次'
}

export function courseDateSummary(course: Course): string {
  const slots = course.slots && course.slots.length ? course.slots : [course]
  const dates = Array.from(new Set(slots.reduce<string[]>((all, slot) => all.concat(slot.dates === undefined ? course.dates || [] : slot.dates), []))).sort()
  if (!dates.length) return isDateBasedCourse(course) ? '按日期排课 · 日期待补充' : course.weeksText || (course.parity === 'odd' ? '仅单周' : '全周')
  return (dates.length === 1 ? dates[0] : dates[0] + ' 至 ' + dates[dates.length - 1]) + ' · ' + dates.length + ' 个上课日'
}

/** 元信息编辑默认完整保留排课；仅显式确认的手动课重排可替换为单一时段。 */
export function buildCourseEditPayload(course: Course | null | undefined, draft: CourseEditDraft, semester: Semester, replaceSchedule = false): Omit<Course, 'id'> {
  const name = draft.name.trim()
  if (!name) throw new Error('请输入课程名称')
  const creditPending = draft.credit.trim() === ''
  const credit = creditPending ? 0 : Number(draft.credit)
  if (!Number.isFinite(credit) || credit < 0 || credit > 30) throw new Error('学分需为 0-30 之间的数字，暂不确定可留空')
  if (course && isDateBasedCourse(course) && replaceSchedule) throw new Error('这门课按具体日期排课，请保留原排课日期与时间')
  const slots = course ? course.slots && course.slots.length ? course.slots : [course] : []
  const singleScheduleChanged = !!course && !isDateBasedCourse(course) && slots.length === 1 && (
    draft.day !== slots[0].day || draft.start !== slots[0].start || draft.end !== slots[0].end || draft.parity !== course.parity
  )
  const shouldReplace = course ? slots.length > 1 ? replaceSchedule : singleScheduleChanged : true
  const teacher = draft.teacher.trim(), room = draft.room.trim()
  const meta = {
    semesterId: course ? course.semesterId || semester.id : semester.id,
    name, teacher, room, credit: Math.round(credit * 10) / 10, creditPending,
    category: draft.category, colorIdx: draft.colorIdx, note: draft.note.trim()
  }
  if (course && !shouldReplace) {
    const teacherChanged = teacher !== course.teacher.trim(), roomChanged = room !== course.room.trim()
    return {
      ...course, ...meta,
      ...(course.dates ? { dates: course.dates.slice() } : {}),
      slots: course.slots ? course.slots.map(slot => ({
        ...slot,
        ...(slot.dates ? { dates: slot.dates.slice() } : {}),
        ...(teacherChanged ? { teacher } : {}),
        ...(roomChanged ? { room } : {})
      })) : course.slots
    }
  }
  if (!Number.isInteger(draft.day) || draft.day < 1 || draft.day > 7 || !Number.isInteger(draft.start) || !Number.isInteger(draft.end)) throw new Error('请选择有效上课时段')
  const start = Math.min(draft.start, draft.end), end = Math.max(draft.start, draft.end)
  if (start < 1 || end > semester.periodsPerDay) throw new Error('上课节次超出了当前课表范围')
  return {
    ...(course || {}), ...meta, sub: course ? course.sub : '',
    day: draft.day, start, end, parity: draft.parity,
    weeksText: draft.parity === 'odd' ? '仅单周' : '全周',
    dates: undefined, startTime: undefined, endTime: undefined,
    slots: [{ day: draft.day, start, end }]
  }
}
