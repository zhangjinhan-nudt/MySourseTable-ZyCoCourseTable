// Node 22.18+: node --test scripts/course-editing.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCourseEditPayload, courseDateSummary, isDateBasedCourse, slotDatesLabel } from '../src/utils/courseEditing.ts'

const semester = { id: 'autumn', periodsPerDay: 12 }
const imported = () => ({
  id: 91, semesterId: 'autumn', name: '智能系统', teacher: '甲老师 / 乙老师', room: '不同教室',
  credit: 0, creditPending: true, importedFrom: 'semester.ics', importKey: 'course-91',
  category: '未分类', sub: '', day: 1, start: 1, end: 2, parity: 'all', weeksText: '按日期排课',
  note: '原始备注', colorIdx: 3,
  slots: [
    { day: 1, start: 1, end: 2, startTime: '08:15', endTime: '09:55', teacher: '甲老师', room: 'A101', dates: ['2026-09-07', '2026-09-14'] },
    { day: 1, start: 1, end: 2, startTime: '08:15', endTime: '09:55', teacher: '乙老师', room: 'A102', dates: ['2026-09-21', '2026-09-28'] },
    { day: 4, start: 7, end: 8, startTime: '15:25', endTime: '17:05', teacher: '乙老师', room: '实验楼', dates: ['2026-09-24'] }
  ]
})
const draft = (course, changes = {}) => ({
  name: course.name, teacher: course.teacher, room: course.room,
  credit: course.creditPending ? '' : String(course.credit), category: course.category,
  colorIdx: course.colorIdx, note: course.note, day: course.day, start: course.start, end: course.end,
  parity: course.parity, ...changes
})

test('editing imported metadata retains all exact dates, original times and teaching stages', () => {
  const original = imported(), before = structuredClone(original)
  const saved = buildCourseEditPayload(original, draft(original, { name: '智能系统进阶', credit: '2.5', note: '新增提醒' }), semester)
  assert.equal(saved.name, '智能系统进阶'); assert.equal(saved.credit, 2.5); assert.equal(saved.creditPending, false)
  assert.equal(saved.note, '新增提醒'); assert.equal(saved.importKey, original.importKey)
  assert.equal(saved.importedFrom, original.importedFrom)
  assert.deepEqual(saved.slots, original.slots); assert.deepEqual(original, before)
  assert.notEqual(saved.slots, original.slots); assert.notEqual(saved.slots[0].dates, original.slots[0].dates)
})

test('only explicitly changed teacher or room applies to every stage, including clearing fields', () => {
  const original = imported()
  const teacherOnly = buildCourseEditPayload(original, draft(original, { teacher: '丙老师' }), semester)
  assert.ok(teacherOnly.slots.every(slot => slot.teacher === '丙老师'))
  assert.deepEqual(teacherOnly.slots.map(slot => slot.room), original.slots.map(slot => slot.room))
  const roomOnly = buildCourseEditPayload(original, draft(original, { room: '' }), semester)
  assert.ok(roomOnly.slots.every(slot => slot.room === ''))
  assert.deepEqual(roomOnly.slots.map(slot => slot.teacher), original.slots.map(slot => slot.teacher))
  const unchanged = buildCourseEditPayload(original, draft(original, { teacher: ' ' + original.teacher + ' ' }), semester)
  assert.deepEqual(unchanged.slots, original.slots)
})

test('blank credit is pending while explicit zero is a confirmed value', () => {
  const original = imported()
  const pending = buildCourseEditPayload(original, draft(original, { credit: '  ' }), semester)
  assert.equal(pending.credit, 0); assert.equal(pending.creditPending, true)
  const zero = buildCourseEditPayload(original, draft(original, { credit: '0' }), semester)
  assert.equal(zero.credit, 0); assert.equal(zero.creditPending, false)
  const cleared = buildCourseEditPayload({ ...original, credit: 3, creditPending: false }, draft(original), semester)
  assert.equal(cleared.creditPending, true)
})

test('legacy manual multi-slot metadata edits do not collapse or rewrite slots', () => {
  const manual = { ...imported(), importedFrom: undefined, slots: [{ day: 1, start: 1, end: 2 }, { day: 5, start: 7, end: 8 }], weeksText: '仅单周', parity: 'odd' }
  const saved = buildCourseEditPayload(manual, draft(manual, { name: '手动课改名', credit: '3' }), semester)
  assert.deepEqual(saved.slots, manual.slots); assert.equal(saved.parity, 'odd'); assert.equal(saved.weeksText, '仅单周')
})

test('manual schedule replacement is explicit and normalizes a new single slot', () => {
  const manual = { ...imported(), importedFrom: undefined, slots: [{ day: 1, start: 1, end: 2 }, { day: 5, start: 7, end: 8 }], startTime: '08:15', endTime: '09:55' }
  const saved = buildCourseEditPayload(manual, draft(manual, { day: 3, start: 6, end: 4, parity: 'odd' }), semester, true)
  assert.deepEqual(saved.slots, [{ day: 3, start: 4, end: 6 }])
  assert.equal(saved.day, 3); assert.equal(saved.start, 4); assert.equal(saved.end, 6)
  assert.equal(saved.weeksText, '仅单周'); assert.equal(saved.startTime, undefined); assert.equal(saved.endTime, undefined)
})

test('imported or date-based schedules cannot be replaced by the weekly controls', () => {
  for (const original of [imported(), { ...imported(), importedFrom: undefined }, { ...imported(), importedFrom: undefined, slots: undefined, dates: [] }]) {
    assert.equal(isDateBasedCourse(original), true)
    assert.throws(() => buildCourseEditPayload(original, draft(original), semester, true), /保留原排课/)
  }
})

test('old single-slot courses keep their structure when only metadata changes', () => {
  const single = { ...imported(), importedFrom: undefined, slots: undefined, credit: 2, creditPending: undefined }
  const saved = buildCourseEditPayload(single, draft(single, { note: '新的备注' }), semester)
  assert.equal(saved.slots, undefined); assert.equal(saved.day, single.day); assert.equal(saved.end, single.end)
  assert.equal(saved.credit, 2); assert.equal(saved.creditPending, false)
})

test('editing a manual single-slot weekday, periods or parity saves without a replacement flag', () => {
  const single = { ...imported(), importedFrom: undefined, slots: undefined }
  for (const changes of [{ day: 4 }, { start: 3, end: 4 }, { parity: 'odd' }]) {
    const form = draft(single, changes)
    const saved = buildCourseEditPayload(single, form, semester)
    assert.deepEqual(saved.slots, [{ day: form.day, start: form.start, end: form.end }])
    assert.equal(saved.parity, form.parity)
  }
})

test('unchanged single-slot selectors retain original clock times even after a control event', () => {
  const single = { ...imported(), importedFrom: undefined, startTime: '08:15', endTime: '09:55', slots: [{ day: 1, start: 1, end: 2, teacher: '阶段老师', startTime: '08:20', endTime: '09:50' }] }
  const saved = buildCourseEditPayload(single, draft(single), semester, true)
  assert.deepEqual(saved.slots, single.slots)
  assert.equal(saved.startTime, single.startTime); assert.equal(saved.endTime, single.endTime)
})

test('new manual courses still create a valid weekly slot and permit unknown credit', () => {
  const source = imported()
  const saved = buildCourseEditPayload(null, draft(source, { day: 2, start: 3, end: 4, parity: 'odd' }), semester)
  assert.deepEqual(saved.slots, [{ day: 2, start: 3, end: 4 }])
  assert.equal(saved.semesterId, semester.id); assert.equal(saved.weeksText, '仅单周'); assert.equal(saved.creditPending, true)
  assert.equal(saved.importedFrom, undefined)
})

test('date summaries deduplicate, sort and show the true range and lesson-day count', () => {
  const original = imported()
  assert.equal(courseDateSummary(original), '2026-09-07 至 2026-09-28 · 5 个上课日')
  assert.equal(slotDatesLabel({ ...original.slots[0], dates: ['2026-09-14', '2026-09-07', '2026-09-14'] }), '2026-09-07 至 2026-09-14 · 2 次')
  assert.equal(slotDatesLabel(original.slots[2]), '2026-09-24 · 1 次')
  assert.equal(courseDateSummary({ ...original, slots: [{ day: 1, start: 1, end: 2 }], dates: ['2026-09-07'] }), '2026-09-07 · 1 个上课日')
  assert.equal(courseDateSummary({ ...original, slots: [{ day: 1, start: 1, end: 2, dates: [] }] }), '按日期排课 · 日期待补充')
})

test('invalid names, credits or newly chosen weekly periods do not produce save payloads', () => {
  const original = imported()
  assert.throws(() => buildCourseEditPayload(original, draft(original, { name: '   ' }), semester), /课程名称/)
  for (const credit of ['NaN', '-1', '31', 'abc']) assert.throws(() => buildCourseEditPayload(original, draft(original, { credit }), semester), /学分/)
  for (const changes of [{ day: 0 }, { start: 0 }, { end: 13 }, { start: 1.5 }]) assert.throws(() => buildCourseEditPayload(null, draft(original, changes), semester), /时段|范围/)
})
