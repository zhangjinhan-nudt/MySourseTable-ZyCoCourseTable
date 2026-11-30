// Node 22.18+: node --test scripts/agenda.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { AGENDA_STORAGE_KEY, agendaPickerRange, createAgendaStore, sortAgenda, validAgendaDate, validateAgendaDraft } from '../src/utils/agenda.ts'

const draft = (overrides = {}) => ({ kind: 'event', title: '课题组汇报', date: '2026-11-30', time: '', location: '', note: '', ...overrides })
function fixture() {
  let data = '', writes = 0, failRead = false, failWrite = false, id = 0, now = 100
  const storage = {
    read(key) { assert.equal(key, AGENDA_STORAGE_KEY); if (failRead) throw new Error('读取失败'); return data },
    write(key, next) { assert.equal(key, AGENDA_STORAGE_KEY); if (failWrite) throw new Error('空间不足'); writes++; data = structuredClone(next) }
  }
  const options = { now: () => now++, newId: () => 'event-' + ++id }
  return {
    store: createAgendaStore(storage, options), reopen: () => createAgendaStore(storage, options),
    data: () => structuredClone(data), writes: () => writes,
    failRead: () => { failRead = true }, failWrite: () => { failWrite = true }, corrupt: value => { data = value }
  }
}

test('date validation rejects impossible dates and handles Gregorian leap years', () => {
  for (const value of ['2024-02-29', '2000-02-29', '0001-01-01', '9999-12-31']) assert.equal(validAgendaDate(value), true)
  for (const value of ['2026-02-29', '1900-02-29', '2026-04-31', '2026-13-01', '2026-00-01', '2026-12-00', '0000-01-01', '2026-1-01']) assert.equal(validAgendaDate(value), false)
})
test('required titles reject whitespace and invisible-only text', () => {
  for (const title of ['', '   \n ', '\u200b\u200d']) assert.throws(() => validateAgendaDraft(draft({ title })), /标题/)
  assert.equal(validateAgendaDraft(draft({ title: '  机器学习\n考试  ' })).title, '机器学习 考试')
})
test('date pickers extend with the chosen year instead of creating thousands of options', () => {
  assert.deepEqual(agendaPickerRange('2026-11-30'), { start: '1996-01-01', end: '2106-12-31' })
  assert.deepEqual(agendaPickerRange('2106-01-01'), { start: '2076-01-01', end: '2186-12-31' })
  assert.equal(agendaPickerRange('9999-01-01').end, '9999-12-31')
  assert.equal(agendaPickerRange('0001-01-01').start, '0001-01-01')
})
test('optional time accepts all-day and real 24-hour times only', () => {
  for (const time of ['', '00:00', '23:59']) assert.equal(validateAgendaDraft(draft({ time })).time, time)
  for (const time of ['24:00', '09:60', '9:00', 'noon']) assert.throws(() => validateAgendaDraft(draft({ time })), /时间/)
})
test('titles and optional details retain their content within explicit limits', () => {
  const value = validateAgendaDraft(draft({ title: ' 考试 ', location: ' A-101 ', note: ' 第一章\n第二章 ' }))
  assert.equal(value.location, 'A-101'); assert.equal(value.note, '第一章\n第二章')
  assert.throws(() => validateAgendaDraft(draft({ title: 'a'.repeat(61) })), /60/)
  assert.throws(() => validateAgendaDraft(draft({ location: 'a'.repeat(121) })), /120/)
  assert.throws(() => validateAgendaDraft(draft({ note: 'a'.repeat(501) })), /500/)
})
test('sort is by local day, all-day first, then time, without mutating source', () => {
  const base = { id: 'a', createdAt: 1, updatedAt: 1 }
  const source = [
    { ...draft({ time: '14:00' }), ...base },
    { ...draft({ date: '2027-01-01' }), ...base, id: 'b' },
    { ...draft(), ...base, id: 'c' },
    { ...draft({ time: '09:00' }), ...base, id: 'd' }
  ]
  assert.deepEqual(sortAgenda(source).map(item => item.id), ['c', 'd', 'a', 'b'])
  assert.deepEqual(source.map(item => item.id), ['a', 'b', 'c', 'd'])
})
test('create, edit, reopen and delete preserve stable identity and local data', () => {
  const f = fixture()
  const first = f.store.save(draft()).entry
  const edited = f.store.save(draft({ kind: 'exam', title: '期末考试', date: '2027-01-08', time: '09:00', location: 'A-101', note: '带学生证' }), first.id).entry
  assert.equal(edited.id, first.id); assert.equal(edited.createdAt, first.createdAt)
  assert.ok(edited.updatedAt > first.updatedAt)
  assert.deepEqual(f.reopen().read(), [edited])
  assert.deepEqual(f.store.remove(edited.id), [])
  assert.deepEqual(f.reopen().read(), [])
})
test('save failure leaves previous records intact and the draft untouched', () => {
  const f = fixture(); const first = f.store.save(draft()).entry
  const before = f.data(); const next = draft({ title: '更新标题' }); const copy = structuredClone(next)
  f.failWrite()
  assert.throws(() => f.store.save(next, first.id), /原日程/)
  assert.deepEqual(f.data(), before); assert.deepEqual(next, copy)
  assert.throws(() => f.store.remove(first.id), /原日程/)
  assert.deepEqual(f.data(), before)
})
test('unreadable or corrupted storage is never overwritten with a fresh list', () => {
  const f = fixture(); f.failRead()
  assert.throws(() => f.store.save(draft()), /读取失败/); assert.equal(f.writes(), 0)
  const broken = fixture(); broken.corrupt({ version: 1, items: [{ id: 'broken', ...draft({ date: '2026-02-30' }), createdAt: 1, updatedAt: 1 }] })
  const before = broken.data()
  assert.throws(() => broken.store.save(draft()), /原数据已保留/)
  assert.deepEqual(broken.data(), before); assert.equal(broken.writes(), 0)
})
test('mutations read latest storage so multiple callers do not overwrite each other', () => {
  const f = fixture(); const second = f.reopen()
  const first = f.store.save(draft()).entry
  second.save(draft({ title: '另一条事项' }))
  f.store.save(draft({ title: '更新第一条' }), first.id)
  assert.deepEqual(f.store.read().map(item => item.title), ['更新第一条', '另一条事项'])
})
test('editing a removed item refuses to create an accidental duplicate', () => {
  const f = fixture(); const item = f.store.save(draft()).entry
  f.store.remove(item.id)
  assert.throws(() => f.store.save(draft(), item.id), /已不存在/)
  assert.deepEqual(f.store.read(), [])
})
