import test from 'node:test'
import assert from 'node:assert/strict'
import { React, renderer, runtime, hooks, api, AppProvider, useApp, Timetable, Schedule, Stats, AddCourseSheet, IMPORTED_COURSES, IMPORTED_SEMESTER } from './helpers/native-app.mjs'

const all = node => [node, ...Array.from(node.childNodes || []).flatMap(all)]
const hasClass = (node, name) => String(node.className).split(' ').includes(name)
const settle = () => new Promise(resolve => setTimeout(resolve, 25))
const dispatch = (node, type = 'tap', detail = {}) => {
  assert.ok(node, 'event target exists')
  hooks.call('dispatchTaroEvent', runtime.createEvent({ type, target: { id: node.id, dataset: {} }, currentTarget: { id: node.id, dataset: {} }, detail }, node), node)
}

test('native app loads a fictional timetable, filters each week and preserves every meeting through editing and reopening', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2030-04-15T04:00:00.000Z') })
  api.storage.clear(); api.requests.length = 0
  api.setReport({ analysis: { score: 6, summary: '虚构课表今日有两次课程。', suggestions: [], generatedAt: new Date().toISOString(), source: 'DeepSeek' }, topics: [], frontierSummary: '', papers: { source: 'arXiv', fetchedAt: new Date().toISOString(), items: [] }, warnings: [] })
  let state, changePage, editId
  function Harness() {
    state = useApp()
    const [page, setPage] = React.useState('timetable')
    changePage = setPage
    if (page === 'edit') return React.createElement(AddCourseSheet, { show: true, course: state.courses.find(c => c.id === editId), onClose: () => setPage('timetable'), onSaved: () => setPage('timetable') })
    return React.createElement(page === 'schedule' ? Schedule : page === 'stats' ? Stats : Timetable)
  }
  const container = runtime.document.createElement('view')
  let root = renderer.createRoot(container)
  const nodes = name => all(container).filter(node => hasClass(node, name))
  const find = name => nodes(name)[0]
  const moveToWeek = async week => { renderer.flushSync(() => state.changeWeek(week - state.week)); await settle() }
  const moveToPage = async page => { renderer.flushSync(() => changePage(page)); await settle() }
  try {
    renderer.flushSync(() => root.render(React.createElement(AppProvider, null, React.createElement(Harness))))
    await settle()
    assert.equal(state.currentSemesterId, IMPORTED_SEMESTER.id)
    assert.equal(state.week, 3)
    assert.equal(state.courses.length, 3)
    assert.equal(nodes('course-card').length, 4)
    assert.ok(nodes('course-card').some(node => node.textContent.includes('示例乙')))
    assert.ok(nodes('course-card').some(node => node.textContent.includes('示例丁')))
    assert.ok(nodes('course-card').every(node => !node.textContent.includes('示例甲')))
    assert.ok(nodes('course-card').some(node => node.textContent.includes('14:15–15:50')))
    assert.ok(find('selected-day-meta').textContent.includes('2 次课程安排'))
    dispatch(find('selected-day-card')); await settle()
    assert.equal(nodes('day-course-card').length, 2)
    assert.ok(nodes('day-course-card').some(node => node.textContent.includes('15:50')))

    await moveToWeek(2)
    assert.ok(nodes('course-card').some(node => node.textContent.includes('示例甲')))
    assert.ok(nodes('course-card').every(node => !node.textContent.includes('示例乙')))
    await moveToWeek(5)
    assert.equal(nodes('course-card').length, 1)
    assert.ok(nodes('course-card').some(node => node.textContent.includes('虚构课程 Gamma')))
    await moveToWeek(8)
    assert.equal(nodes('course-card').length, 0)

    await moveToWeek(3); await moveToPage('schedule')
    assert.equal(nodes('tl-item').length, 2)
    assert.ok(find('today-courses-card').textContent.includes('示例乙'))
    assert.ok(find('today-courses-card').textContent.includes('15:50'))
    const request = api.requests.find(item => item.url.endsWith('/api/recommendations'))
    assert.equal(request.data.enrollments.length, 3)
    assert.deepEqual(request.data.courses.map(c => [c.start, c.end]), [['08:15', '09:50'], ['14:15', '15:50']])

    await moveToPage('stats')
    assert.ok(container.textContent.includes('3 门学分待补充'))
    assert.ok(container.textContent.includes('课程类别占比 · 3 门'))

    const original = state.courses.find(c => c.name === '虚构课程 Alpha')
    editId = original.id
    await moveToPage('edit')
    assert.equal(find('course-edit-replace-schedule'), undefined)
    dispatch(find('course-edit-name'), 'input', { value: '虚构课程 Alpha（已备注）' })
    await settle()
    dispatch(find('course-edit-credit'), 'input', { value: '3' })
    await settle()
    dispatch(find('course-edit-note-input'), 'input', { value: '保留分阶段教师和全部上课日期' })
    await settle()
    dispatch(find('course-edit-save')); await settle()
    const edited = state.courses.find(c => c.id === original.id)
    assert.equal(edited.name, '虚构课程 Alpha（已备注）')
    assert.equal(edited.credit, 3)
    assert.equal(edited.creditPending, false)
    assert.equal(edited.note, '保留分阶段教师和全部上课日期')
    assert.deepEqual(edited.slots, original.slots)
    assert.equal(edited.importKey, original.importKey)
    assert.deepEqual(IMPORTED_COURSES.find(c => c.id === original.id).slots, original.slots)

    renderer.flushSync(() => root.unmount()); await settle()
    root = renderer.createRoot(container)
    renderer.flushSync(() => root.render(React.createElement(AppProvider, null, React.createElement(Harness))))
    await settle()
    assert.equal(state.courses.length, 3)
    assert.equal(state.courses.find(c => c.id === original.id).name, edited.name)
    assert.equal(state.courses.reduce((count, c) => count + c.slots.reduce((n, slot) => n + slot.dates.length, 0), 0), 16)
    const sourceSemester = state.semester
    const sourceCourses = state.courses
    renderer.flushSync(() => state.addSemester('虚构学期副本', true)); await settle()
    assert.equal(state.semester.startDate, sourceSemester.startDate)
    assert.equal(state.semester.totalWeeks, sourceSemester.totalWeeks)
    assert.deepEqual(state.semester.holidays, sourceSemester.holidays)
    assert.equal(state.week, 3)
    assert.equal(nodes('course-card').length, 4)
    assert.equal(state.courses.length, 3)
    assert.equal(state.allCourses.length, 6)
    state.courses.forEach((course, i) => {
      assert.deepEqual(course.slots, sourceCourses[i].slots)
      assert.notEqual(course.slots[0].dates, sourceCourses[i].slots[0].dates)
    })
  } finally { renderer.flushSync(() => root.unmount()); await settle() }
})
