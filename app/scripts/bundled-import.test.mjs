import test from 'node:test'
import assert from 'node:assert/strict'
import { api, storageUtils, installBundledTimetable, IMPORT_ID, IMPORTED_COURSES, IMPORTED_SEMESTER } from './helpers/native-app.mjs'

const original = () => ({
  semesters: [{ ...IMPORTED_SEMESTER, id: 'existing', name: '原有学期' }],
  courses: [{ ...IMPORTED_COURSES[0], semesterId: 'existing', id: IMPORTED_COURSES[0].id, name: '原有课程', importedFrom: undefined, importKey: undefined }],
  settings: { ...storageUtils.defaultSettings(), themeKey: 'moye', bgMode: 'image', bgUrl: 'wxfile://wallpaper', weekOffset: 2 },
  currentSemesterId: 'existing'
})

test('fresh installation opens the supplied timetable without adding demo courses', () => {
  api.storage.clear()
  const state = storageUtils.loadState()
  assert.equal(state.semesters.length, 1)
  assert.equal(state.currentSemesterId, IMPORTED_SEMESTER.id)
  assert.equal(state.semesters[0].startDate, IMPORTED_SEMESTER.startDate)
  assert.equal(state.semesters[0].totalWeeks, 8)
  assert.equal(state.courses.length, 3)
  assert.equal(state.courses.reduce((n, course) => n + course.slots.reduce((total, slot) => total + slot.dates.length, 0), 0), 16)
  assert.equal(state.settings.weekOffset, 0)
  assert.ok(state.settings.appliedImports.includes(IMPORT_ID))
})

test('merging preserves existing data and appearance, remaps id collisions and selects the import', () => {
  const before = original()
  const state = installBundledTimetable(before)
  assert.equal(before.courses.length, 1)
  assert.equal(state.semesters.length, 2)
  assert.equal(state.courses.length, 4)
  assert.equal(state.courses[0], before.courses[0])
  assert.equal(new Set(state.courses.map(course => course.id)).size, 4)
  assert.equal(state.currentSemesterId, IMPORTED_SEMESTER.id)
  assert.equal(state.settings.themeKey, 'moye')
  assert.equal(state.settings.bgUrl, 'wxfile://wallpaper')
  assert.equal(state.settings.weekOffset, 0)
})

test('a partial first save resumes by stable import key without overwriting edited or deleted records', () => {
  const started = installBundledTimetable(original())
  const imported = started.courses.filter(course => course.semesterId === IMPORTED_SEMESTER.id)
  const edited = { ...imported[0], name: '已手动改名', deletedAt: 123 }
  const partial = { ...started, settings: { ...started.settings, appliedImports: [] }, courses: [started.courses[0], edited, imported[1]] }
  const recovered = installBundledTimetable(partial)
  assert.equal(recovered.courses.length, 4)
  assert.equal(recovered.courses.find(course => course.importKey === edited.importKey), edited)
  assert.equal(new Set(recovered.courses.map(course => course.id)).size, 4)
})

test('after import, deletion, edits and a different selected semester remain unchanged on reopening', () => {
  const state = installBundledTimetable(original())
  const edited = { ...state, currentSemesterId: 'existing', courses: state.courses.slice(0, 2) }
  assert.equal(installBundledTimetable(edited), edited)
  api.storage.clear()
  storageUtils.saveState(edited)
  assert.equal(storageUtils.flushState(), true)
  const reopened = storageUtils.loadState()
  assert.equal(reopened.currentSemesterId, 'existing')
  assert.equal(reopened.courses.length, 2)
  assert.deepEqual(reopened.settings.appliedImports, [IMPORT_ID])
})

test('custom agendas remain untouched and nested imported arrays do not alias the bundled source', () => {
  const agenda = { version: 1, items: [{ title: '我的考试' }] }
  api.storage.clear(); api.storage.set('mct:agenda:v1', agenda)
  const state = storageUtils.loadState()
  const sourceDate = IMPORTED_COURSES[0].slots[0].dates[0]
  state.courses[0].slots[0].dates[0] = '2099-01-01'
  assert.equal(IMPORTED_COURSES[0].slots[0].dates[0], sourceDate)
  assert.equal(api.storage.get('mct:agenda:v1'), agenda)
})

test('a public build without a bundled timetable preserves demo or previously saved local data', () => {
  const before = original()
  assert.equal(installBundledTimetable(before, false, null), before)
  assert.equal(installBundledTimetable(before, true, null), before)
})
