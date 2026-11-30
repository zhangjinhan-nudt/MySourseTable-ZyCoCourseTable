import test from 'node:test'
import assert from 'node:assert/strict'
import { React, renderer, runtime, hooks, api, AppProvider, PageShell, CustomScheduleCard } from './helpers/native-app.mjs'

const h = React.createElement
const waitRender = () => new Promise(resolve => setTimeout(resolve, 20))
const all = node => [node, ...Array.from(node.childNodes || []).flatMap(all)]
const records = () => { const value = api.storage.get('mct:agenda:v1'); return value ? value.items : [] }
function mount(clear = true) {
  if (clear) api.storage.clear()
  api.setWriteFailure(false); api.setConfirmation(true)
  const container = runtime.document.createElement('view')
  const root = renderer.createRoot(container)
  const openStates = []
  renderer.flushSync(() => root.render(h(AppProvider, null,
    h(PageShell, null, h(CustomScheduleCard, { date: '2026-11-30', onSheetChange: value => openStates.push(value) })))))
  return {
    container, openStates,
    find: name => all(container).find(node => String(node.className).split(' ').includes(name)),
    close: async () => { api.setWriteFailure(false); renderer.flushSync(() => root.unmount()); await waitRender() }
  }
}
function dispatch(node, type = 'tap', value) {
  assert.ok(node, 'interaction target must exist')
  const event = runtime.createEvent({ type, timeStamp: Date.now(), target: { id: node.id, dataset: {} }, currentTarget: { id: node.id, dataset: {} }, detail: value === undefined ? {} : { value } }, node)
  hooks.call('dispatchTaroEvent', event, node)
}
async function interact(view, name, type = 'tap', value) {
  dispatch(view.find(name), type, value)
  await waitRender()
}

test('create an exam, reopen storage, reschedule it, then cancel and confirm deletion', async () => {
  let view = mount()
  try {
    await interact(view, 'agenda-add')
    assert.equal(view.openStates.at(-1), true)
    await interact(view, 'agenda-kind-exam')
    await interact(view, 'agenda-title-input', 'input', '机器学习期末考试')
    await interact(view, 'agenda-date-picker', 'change', '2026-12-10')
    await interact(view, 'agenda-time-picker', 'change', '09:30')
    await interact(view, 'agenda-location-input', 'input', 'A-202')
    await interact(view, 'agenda-note-input', 'input', '携带学生证')
    const save = view.find('agenda-save')
    dispatch(save); dispatch(save)
    await waitRender()
    assert.equal(records().length, 1, 'rapid duplicate save must not create two records')
    const first = records()[0]
    assert.equal(first.kind, 'exam'); assert.equal(first.title, '机器学习期末考试')
    assert.equal(first.date, '2026-12-10'); assert.equal(first.time, '09:30')
    assert.equal(first.location, 'A-202'); assert.equal(first.note, '携带学生证')
    assert.equal(view.openStates.at(-1), false)
    assert.ok(view.find('agenda-entry-title').textContent.includes(first.title))

    await view.close(); view = mount(false); await waitRender()
    await interact(view, 'agenda-manage')
    await interact(view, 'agenda-managed-entry')
    await interact(view, 'agenda-title-input', 'input', '机器学习补考')
    await interact(view, 'agenda-date-picker', 'change', '2026-12-11')
    await interact(view, 'agenda-all-day')
    await interact(view, 'agenda-save')
    assert.equal(records().length, 1); assert.equal(records()[0].id, first.id)
    assert.equal(records()[0].date, '2026-12-11'); assert.equal(records()[0].time, '')
    await interact(view, 'agenda-entry')
    api.setConfirmation(false)
    await interact(view, 'agenda-delete')
    assert.equal(records().length, 1)
    assert.equal(view.openStates.at(-1), true)
    api.setConfirmation(true)
    await interact(view, 'agenda-delete')
    assert.equal(records().length, 0)
    assert.equal(view.openStates.at(-1), false)
  } finally { await view.close() }
})

test('invalid entries and failed writes keep the editor open without losing the saved entry or draft', async () => {
  const view = mount()
  try {
    await interact(view, 'agenda-add')
    await interact(view, 'agenda-save')
    assert.equal(records().length, 0)
    assert.match(view.find('agenda-editor-error').textContent, /标题/)
    await interact(view, 'agenda-title-input', 'input', '课题组汇报')
    await interact(view, 'agenda-save')
    assert.equal(records().length, 1)
    await interact(view, 'agenda-entry')
    await interact(view, 'agenda-title-input', 'input', '修改后的汇报')
    api.setWriteFailure(true)
    await interact(view, 'agenda-save')
    assert.equal(records()[0].title, '课题组汇报')
    assert.equal(view.find('agenda-title-input').value, '修改后的汇报')
    assert.equal(view.openStates.at(-1), true)
    assert.match(view.find('agenda-editor-error').textContent, /保留/)
    api.setWriteFailure(false)
    await interact(view, 'agenda-save')
    assert.equal(records()[0].title, '修改后的汇报')
    assert.equal(view.openStates.at(-1), false)
  } finally { await view.close() }
})
