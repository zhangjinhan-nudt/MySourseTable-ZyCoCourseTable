import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'

const require = createRequire(import.meta.url)
const ts = require('typescript')
function load(name, modules = {}) {
  const source = readFileSync(new URL('../src/' + name + '.ts', import.meta.url), 'utf8')
  const output = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS } }).outputText
  const exported = {}
  vm.runInNewContext(output, { exports: exported, require: id => {
    assert.ok(id in modules, 'unexpected dependency: ' + id)
    return modules[id]
  } })
  return exported
}
const date = load('utils/date')
const { courseSlotsOnDate, courseSlotsForWeek, expandCourse, resolveSlotCourse, slotClock, slotTimeLabel, clockMinutes, summarizeCredits } = load('utils/courseLayout', { './date': date })
const plain = value => JSON.parse(JSON.stringify(value))
const semester = { id: 'term', name: '秋季', startDate: '2030-04-01', totalWeeks: 16, periodsPerDay: 10,
  periodTimes: [{ start: '08:00', end: '08:45' }, { start: '08:55', end: '09:40' }], weekStart: 1, holidays: [], createdAt: '' }
const base = { id: 1, name: '分阶段教学', teacher: '默认教师', room: '默认教室', credit: 0, category: '未分类', sub: '',
  day: 1, start: 1, end: 2, parity: 'all', weeksText: '按日期', note: '', colorIdx: 0 }
const staged = { ...base, importedFrom: 'ics', creditPending: true, slots: [
  { day: 1, start: 1, end: 2, dates: ['2030-04-08'], startTime: '09:00', endTime: '10:30', teacher: '甲老师', room: 'A101' },
  { day: 1, start: 1, end: 2, dates: ['2030-04-15'], startTime: '09:00', endTime: '10:30', teacher: '乙老师', room: 'B202' },
  { day: 4, start: 5, end: 6, dates: ['2030-04-11'], startTime: '14:00', endTime: '15:30', teacher: '丙老师', room: '实验室' }
] }

test('teaching phases and multiple slots keep their own dates, teacher and room', () => {
  const second = courseSlotsForWeek([staged], semester, 2, true)
  assert.deepEqual(plain(second.map(item => [item.slot.day, item.course.teacher, item.course.room])), [[1, '甲老师', 'A101'], [4, '丙老师', '实验室']])
  const third = courseSlotsForWeek([staged], semester, 3, true)
  assert.equal(third.length, 1)
  assert.equal(third[0].course.teacher, '乙老师')
  assert.equal(courseSlotsForWeek([staged], semester, 4, true).length, 0)
  assert.equal(courseSlotsOnDate(staged, '2030-04-08', semester)[0].course.teacher, second[0].course.teacher)
  assert.equal(staged.teacher, '默认教师')
  assert.equal(staged.slots.length, 3)
})

test('exact dates override parity and the stored weekday, while absent dates retain legacy recurrence', () => {
  const exact = { ...base, parity: 'odd', dates: ['2030-04-09'] }
  const occurrences = courseSlotsOnDate(exact, '2030-04-09', semester, 2)
  assert.equal(occurrences.length, 1)
  assert.equal(occurrences[0].slot.day, 2)
  assert.equal(courseSlotsOnDate(exact, '2030-04-08', semester, 2).length, 0)
  assert.equal(courseSlotsOnDate({ ...base, parity: 'odd' }, '2030-04-08', semester).length, 0)
  assert.equal(courseSlotsOnDate({ ...base, parity: 'odd' }, '2030-04-15', semester).length, 1)
  assert.equal(courseSlotsOnDate(base, '2030-04-08', semester).length, 1)
})

test('explicitly empty slot dates do not inherit or revive weekly recurrence', () => {
  const disabled = { ...base, dates: ['2030-04-08'], slots: [{ day: 1, start: 1, end: 2, dates: [] }] }
  assert.equal(courseSlotsOnDate(disabled, '2030-04-08', semester).length, 0)
  assert.equal(courseSlotsForWeek([disabled], semester, 2, true).length, 0)
  assert.equal(courseSlotsOnDate({ ...base, dates: [] }, '2030-04-08', semester).length, 0)
  const inherited = { ...base, dates: ['2030-04-08'], slots: [{ day: 1, start: 1, end: 2 }] }
  assert.equal(courseSlotsOnDate(inherited, '2030-04-08', semester).length, 1)
})

test('non-current-week ghosts are legacy odd-week courses only', () => {
  const odd = { ...base, parity: 'odd' }
  assert.equal(courseSlotsForWeek([odd], semester, 2).length, 0)
  const ghosts = courseSlotsForWeek([odd], semester, 2, true)
  assert.equal(ghosts.length, 1)
  assert.equal(ghosts[0].off, true)
  assert.equal(courseSlotsForWeek([{ ...odd, importedFrom: 'ics' }], semester, 2, true).length, 0)
  assert.equal(courseSlotsForWeek([{ ...odd, dates: ['2030-04-15'] }], semester, 2, true).length, 0)
})

test('holiday suppression and semester boundaries are shared by daily and weekly views', () => {
  const short = { ...semester, totalWeeks: 1 }
  assert.equal(courseSlotsOnDate(base, '2030-03-25', short).length, 0)
  assert.equal(courseSlotsOnDate(base, '2030-04-01', short).length, 1)
  assert.equal(courseSlotsOnDate(base, '2030-04-08', short).length, 0)
  const sunday = { ...base, day: 7 }
  assert.equal(courseSlotsOnDate(sunday, '2030-04-07', short).length, 1)
  const holiday = { ...semester, holidays: ['2030-04-08'] }
  assert.equal(courseSlotsOnDate(staged, '2030-04-08', holiday).length, 0)
  assert.equal(courseSlotsForWeek([staged], holiday, 2, true).length, 1)
  assert.equal(courseSlotsForWeek([{ ...base, parity: 'odd' }], holiday, 2, true).length, 0)
})

test('original times survive semester changes and unknown periods never fabricate a clock', () => {
  const slot = staged.slots[0]
  const changed = { ...semester, periodTimes: [{ start: '07:00', end: '' }, { start: '', end: '08:30' }] }
  assert.deepEqual(plain(slotClock(slot, changed)), { start: '09:00', end: '10:30', known: true })
  assert.equal(slotTimeLabel(slot, changed), '09:00–10:30')
  assert.deepEqual(plain(slotClock(base, semester)), { start: '08:00', end: '09:40', known: true })
  const incomplete = { ...semester, periodTimes: [{ start: '', end: '' }, { start: '', end: '' }] }
  assert.deepEqual(plain(slotClock(base, incomplete)), { start: '', end: '', known: false })
  assert.match(slotTimeLabel(base, incomplete), /时间待补充/)
  assert.equal(clockMinutes(''), null)
  assert.equal(clockMinutes('24:00'), null)
  assert.equal(clockMinutes('09:00'), 540)
  assert.equal(slotClock({ ...base, startTime: '10:00', endTime: '09:00' }, semester).known, false)
})

test('slot resolution preserves all phases and source metadata without modifying the editable course', () => {
  const original = { ...staged, importKey: 'section-1' }
  const resolved = resolveSlotCourse(original, expandCourse(original)[1])
  assert.equal(resolved.teacher, '乙老师')
  assert.equal(resolved.startTime, '09:00')
  assert.deepEqual(plain(resolved.slots), plain(original.slots))
  assert.equal(resolved.importKey, 'section-1')
  assert.equal(original.teacher, '默认教师')
  assert.equal(original.startTime, undefined)
  const mixed = { ...base, slots: [{ day: 1, start: 1, end: 2, teacher: '覆盖教师', dates: ['2030-04-08'], startTime: '10:00', endTime: '11:30' }, { day: 4, start: 1, end: 2 }] }
  const focused = resolveSlotCourse(mixed, expandCourse(mixed)[0])
  assert.equal(focused.teacher, '覆盖教师')
  assert.equal(expandCourse(focused)[1].teacher, '默认教师')
  assert.equal(expandCourse(focused)[1].dates, undefined)
  assert.equal(slotClock(expandCourse(focused)[1], semester).start, '08:00')
})

test('pending credits stay out of totals while logical course count and explicit zero credits remain valid', () => {
  const unknown = Array.from({ length: 9 }, (_, i) => ({ ...staged, id: i + 1 }))
  assert.deepEqual(plain(summarizeCredits(unknown)), { credits: 0, pending: 9, confirmed: 0 })
  assert.deepEqual(plain(summarizeCredits(unknown.concat({ ...base, id: 10, credit: 2 }, { ...base, id: 11, credit: 0 }))), { credits: 2, pending: 9, confirmed: 2 })
})

test('fictional fixture retains all meetings without historical phase ghosts', () => {
  const { IMPORTED_COURSES, IMPORTED_SEMESTER } = load('../scripts/fixtures/timetable')
  assert.equal(IMPORTED_COURSES.length, 3)
  assert.equal(IMPORTED_COURSES.reduce((sum, course) => sum + course.slots.length, 0), 6)
  let meetings = 0
  for (let week = 1; week <= IMPORTED_SEMESTER.totalWeeks; week += 1) {
    const normal = courseSlotsForWeek(IMPORTED_COURSES, IMPORTED_SEMESTER, week)
    const withOffWeek = courseSlotsForWeek(IMPORTED_COURSES, IMPORTED_SEMESTER, week, true)
    assert.equal(withOffWeek.length, normal.length)
    meetings += normal.length
    for (const item of normal) {
      assert.equal(item.off, false)
      assert.equal(slotClock(item.slot, IMPORTED_SEMESTER).known, true)
      assert.equal(item.course.teacher, item.slot.teacher)
      assert.equal(item.course.room, item.slot.room)
    }
    const daily = date.datesOfWeek(IMPORTED_SEMESTER, week).flatMap(day => IMPORTED_COURSES.flatMap(course => courseSlotsOnDate(course, day, IMPORTED_SEMESTER)))
    assert.equal(daily.length, normal.length)
  }
  assert.equal(meetings, 16)
  assert.deepEqual(plain(summarizeCredits(IMPORTED_COURSES)), { credits: 0, pending: 3, confirmed: 0 })
})
