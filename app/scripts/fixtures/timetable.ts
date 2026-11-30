// Entirely fictional integration fixture, unrelated to any user's timetable.
import type { Course, CourseTimeSlot, Semester } from '../../src/constants'

export const IMPORT_ID = 'fictional-integration-term'
export const IMPORTED_SEMESTER: Semester = {
  id: 'fictional-term', name: '虚构测试学期', startDate: '2030-04-01', totalWeeks: 8,
  periodsPerDay: 6, periodTimes: [
    { start: '08:15', end: '' }, { start: '', end: '09:50' },
    { start: '10:15', end: '' }, { start: '', end: '11:50' },
    { start: '14:15', end: '' }, { start: '', end: '15:50' }
  ], weekStart: 1, holidays: [], createdAt: '2030-01-01T00:00:00Z'
}
const slot = (day: number, start: number, end: number, dates: string[], teacher: string, room: string): CourseTimeSlot => ({
  day, start, end, dates, teacher, room,
  startTime: IMPORTED_SEMESTER.periodTimes[start - 1].start,
  endTime: IMPORTED_SEMESTER.periodTimes[end - 1].end
})
const course = (id: number, name: string, slots: CourseTimeSlot[]): Course => ({
  id, name, semesterId: IMPORTED_SEMESTER.id, teacher: '示例教师', room: '示例教室',
  credit: 0, creditPending: true, category: '未分类', sub: '', day: slots[0].day, start: slots[0].start, end: slots[0].end,
  parity: 'all', weeksText: '虚构日期排课', note: '仅用于自动化测试', colorIdx: id % 4,
  importedFrom: IMPORT_ID, importKey: IMPORT_ID + ':' + id, slots
})
export const IMPORTED_COURSES: Course[] = [
  course(1001, '虚构课程 Alpha', [
    slot(1, 1, 2, ['2030-04-01', '2030-04-08'], '示例甲', '虚构 A 室'),
    slot(1, 1, 2, ['2030-04-15', '2030-04-22'], '示例乙', '虚构 B 室'),
    slot(3, 3, 4, ['2030-04-03', '2030-04-10', '2030-04-17', '2030-04-24'], '示例丙', '虚构 C 室')
  ]),
  course(1002, '虚构课程 Beta', [
    slot(1, 5, 6, ['2030-04-01', '2030-04-08', '2030-04-15', '2030-04-22'], '示例丁', '虚构 D 室')
  ]),
  course(1003, '虚构课程 Gamma', [
    slot(5, 1, 2, ['2030-05-03', '2030-05-10'], '示例戊', '虚构 E 室'),
    slot(7, 5, 6, ['2030-04-14', '2030-04-21'], '示例己', '虚构 F 室')
  ])
]
export const TIMETABLE = { id: IMPORT_ID, semester: IMPORTED_SEMESTER, courses: IMPORTED_COURSES }
