import type { Course, Semester } from '../constants'
import type { StoredState } from './storage'
import { TIMETABLE } from '@timetable-data'
import type { TimetableBundle } from '../data/timetableTypes'

const cloneCourse = (course: Course): Course => ({
  ...course,
  dates: course.dates ? course.dates.slice() : undefined,
  slots: course.slots ? course.slots.map(slot => ({ ...slot, dates: slot.dates ? slot.dates.slice() : undefined })) : undefined
})
const cloneSemester = (semester: Semester): Semester => ({ ...semester,
  periodTimes: semester.periodTimes.map(period => ({ ...period })), holidays: semester.holidays.slice()
})

/** 可选本地课表仅合并一次；公开构建保留演示课表或用户已保存的数据。 */
export function installBundledTimetable(state: StoredState, freshInstallation = false, bundle: TimetableBundle | null = TIMETABLE): StoredState {
  if (!bundle) return state
  const { id: IMPORT_ID, courses: IMPORTED_COURSES, semester: IMPORTED_SEMESTER } = bundle
  const applied = Array.isArray(state.settings.appliedImports) ? state.settings.appliedImports : []
  if (applied.includes(IMPORT_ID)) return state
  const semesters = freshInstallation ? [] : state.semesters.slice()
  const courses = freshInstallation ? [] : state.courses.slice()
  if (!semesters.some(item => item.id === IMPORTED_SEMESTER.id)) semesters.push(cloneSemester(IMPORTED_SEMESTER))
  const ids = new Set(courses.map(course => course.id))
  let nextId = courses.concat(IMPORTED_COURSES).reduce((max, course) => Number.isFinite(course.id) ? Math.max(max, course.id) : max, 0) + 1
  for (const original of IMPORTED_COURSES) {
    // 分键写入中断后重试，依然保留已经写入的课程及用户修改。
    const existing = courses.some(course => course.semesterId === IMPORTED_SEMESTER.id &&
      ((original.importKey && course.importKey === original.importKey) ||
        (!course.importKey && course.id === original.id && course.importedFrom === IMPORT_ID)))
    if (existing) continue
    const imported = cloneCourse(original)
    if (ids.has(imported.id)) {
      while (ids.has(nextId)) nextId++
      imported.id = nextId++
    }
    ids.add(imported.id)
    courses.push(imported)
  }
  return { semesters, courses, currentSemesterId: IMPORTED_SEMESTER.id,
    settings: { ...state.settings, weekOffset: 0, appliedImports: applied.concat(IMPORT_ID) }
  }
}
