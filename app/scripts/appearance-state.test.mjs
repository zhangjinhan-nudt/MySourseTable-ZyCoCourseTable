import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'
import { createDeferredCommit } from '../src/utils/deferredCommit.ts'

const require = createRequire(import.meta.url)
const ts = require('typescript')
function loadUtility(name, modules, globals = {}) {
  const source = readFileSync(new URL('../src/utils/' + name + '.ts', import.meta.url), 'utf8')
  const output = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS } }).outputText
  const exported = {}
  vm.runInNewContext(output, {
    exports: exported,
    require: id => { assert.ok(id in modules, 'unexpected dependency: ' + id); return modules[id] },
    setTimeout, clearTimeout, console,
    process: { env: { TARO_ENV: 'weapp' } }, ...globals
  })
  return exported
}

test('continuous input writes only the latest snapshot, flush leaves no stale timer', async () => {
  const written = []
  const commit = createDeferredCommit(value => written.push(value), 10)
  commit.queue({ alpha: .3 }); commit.queue({ alpha: .6 }); commit.queue({ alpha: .9 })
  assert.equal(written.length, 0)
  assert.equal(commit.flush(), true)
  assert.deepEqual(written, [{ alpha: .9 }])
  await new Promise(resolve => setTimeout(resolve, 25))
  assert.equal(written.length, 1)
})

test('storage failure retains the newest unsaved snapshot for lifecycle flush', () => {
  let offline = true
  const written = []
  const commit = createDeferredCommit(value => { if (offline) throw new Error('quota'); written.push(value) })
  commit.queue('old')
  assert.equal(commit.flush(), false)
  commit.queue('latest')
  offline = false
  assert.equal(commit.flush(), true)
  assert.deepEqual(written, ['latest'])
})

test('an update queued during a commit is not discarded', () => {
  const written = []
  const commit = createDeferredCommit(value => { written.push(value); if (value === 1) commit.queue(2) })
  commit.queue(1); commit.flush(); commit.flush()
  assert.deepEqual(written, [1, 2])
})

function storageFixture(initial = {}, behavior = {}) {
  const values = new Map(Object.entries(initial))
  const writes = []
  const cleanups = []
  const storage = loadUtility('storage', {
    '@tarojs/taro': { default: { getStorageSync: key => values.get(key), setStorageSync: (key, value) => { if (behavior.failKey === key) throw new Error('quota'); values.set(key, value); writes.push({ key, value }) } } },
    '../constants': { COURSES: [], PERIOD_TIMES: [{ start: '08:00', end: '08:45' }], THEMES: { qingdai: { dark: false }, hailan: { dark: false } } },
    './date': { addDays: (date, count) => new Date(date.getTime() + count * 86400000), fmtYmd: date => date.toISOString().slice(0, 10) },
    './deferredCommit': { createDeferredCommit },
    './background': { cleanupUnusedBackgrounds: active => cleanups.push(active) },
    './bundledImport': { installBundledTimetable: state => state }
  })
  return { storage, values, writes, cleanups }
}

test('appearance changes do not rewrite courses, semester data or the background image', () => {
  const { storage, writes, values } = storageFixture()
  const state = storage.loadState()
  state.settings.bgUrl = 'data:image/jpeg;base64,large-persisted-image'
  state.settings.bgMode = 'image'
  storage.saveState(state); storage.flushState()
  writes.length = 0
  storage.saveState({ ...state, settings: { ...state.settings, cardAlpha: .75, themeKey: 'hailan' } })
  storage.flushState()
  assert.deepEqual(writes.map(write => write.key), ['mct:settings'])
  assert.equal(values.get('mct:settings').bgUrl, null)
  assert.equal(values.get('mct:background').url, state.settings.bgUrl)
})

test('legacy embedded background survives migration and reload', () => {
  const source = 'data:image/jpeg;base64,legacy-image'
  const fixture = storageFixture({ 'mct:settings': { bgMode: 'image', bgUrl: source } })
  const state = fixture.storage.loadState()
  assert.equal(state.settings.bgUrl, source)
  fixture.storage.saveState(state); fixture.storage.flushState()
  assert.equal(fixture.storage.loadState().settings.bgUrl, source)
  const cleared = { ...state, settings: { ...state.settings, bgMode: 'default', bgUrl: null } }
  fixture.storage.saveState(cleared); fixture.storage.flushState()
  assert.equal(fixture.storage.loadState().settings.bgUrl, null)
})

test('partial storage failure never cleans the old background before the settings retry succeeds', () => {
  const behavior = {}
  const { storage, cleanups } = storageFixture({}, behavior)
  const state = storage.loadState()
  state.settings.bgUrl = 'old-image'
  storage.saveState(state); storage.flushState()
  assert.deepEqual(cleanups, ['old-image'])
  behavior.failKey = 'mct:settings'
  storage.saveState({ ...state, settings: { ...state.settings, bgUrl: 'new-image', bgMode: 'image' } })
  assert.equal(storage.flushState(), false)
  assert.deepEqual(cleanups, ['old-image'])
  delete behavior.failKey
  assert.equal(storage.flushState(), true)
  assert.deepEqual(cleanups, ['old-image', 'new-image'])
})

test('background validation precedes saving and publication', async () => {
  const events = []
  const background = loadUtility('background', {
    '@tarojs/taro': { default: {
      getImageInfo: async ({ src }) => { events.push('read:' + src); return { width: 100, height: 100 } },
      saveFile: async () => { events.push('save'); return { savedFilePath: 'wxfile://saved' } },
      removeSavedFile: async () => {}
    } }
  })
  const result = await background.persistBackground('wxfile://temp')
  assert.deepEqual(events, ['read:wxfile://temp', 'save', 'read:wxfile://saved'])
  assert.equal(result, 'wxfile://saved')
})

test('invalid image fails before saving; a broken saved copy is removed', async () => {
  let saves = 0
  let removed = ''
  const background = loadUtility('background', {
    '@tarojs/taro': { default: {
      getImageInfo: async ({ src }) => { if (src !== 'good-temp') throw new Error('cannot decode'); return { width: 100, height: 100 } },
      saveFile: async () => { saves++; return { savedFilePath: 'broken-copy' } },
      removeSavedFile: async ({ filePath }) => { removed = filePath }
    } }
  })
  await assert.rejects(background.persistBackground('bad-temp'), /cannot decode/)
  assert.equal(saves, 0)
  await assert.rejects(background.persistBackground('good-temp'), /cannot decode/)
  assert.equal(removed, 'broken-copy')
})

test('H5 reuses a short display URL while retaining the persisted image source', () => {
  let created = 0
  const background = loadUtility('background', { '@tarojs/taro': { default: {} } }, {
    process: { env: { TARO_ENV: 'h5' } }, Blob, atob,
    URL: { createObjectURL: () => 'blob:cached-' + (++created) }
  })
  const source = 'data:image/jpeg;base64,' + Buffer.from('persisted image').toString('base64')
  assert.equal(background.backgroundDisplayUrl(source), 'blob:cached-1')
  assert.equal(background.backgroundDisplayUrl(source), 'blob:cached-1')
  assert.equal(created, 1)
})

test('H5 tabbar receives the latest theme after its event handlers become ready', async () => {
  let element = null
  let notifyMutation
  let markReady
  const ready = new Promise(resolve => { markReady = resolve })
  const calls = []
  const modules = {
    '@tarojs/taro': { default: {
      setTabBarStyle: async value => { calls.push(value) },
      setTabBarItem: async () => {}
    } },
    '../constants': { THEMES: {
      qingdai: { surface: '#fff', textSub: '#888', primary: '#6786a7' },
      moye: { surface: '#222', textSub: '#aaa', primary: '#8fa8c8' }
    } }
  }
  const source = readFileSync(new URL('../src/utils/tabbar.ts', import.meta.url), 'utf8')
  for (const match of source.matchAll(/from '(\.\.\/assets\/[^']+)'/g)) modules[match[1]] = { default: match[1] }
  const tabbar = loadUtility('tabbar', modules, {
    process: { env: { TARO_ENV: 'h5' } },
    document: { querySelector: () => element, documentElement: {} },
    customElements: { whenDefined: async () => {} },
    MutationObserver: class { constructor(fn) { notifyMutation = fn } observe() {} disconnect() {} },
    Image: class {}
  })
  const stop = tabbar.watchTabBarTheme()
  tabbar.applyTabBarTheme('qingdai')
  assert.equal(calls.length, 0)
  element = { isConnected: true, componentOnReady: () => ready }
  notifyMutation()
  tabbar.applyTabBarTheme('moye')
  assert.equal(calls.length, 0)
  markReady(element)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 1)
  assert.equal(calls[0].selectedColor, '#8fa8c8')
  stop()
})
