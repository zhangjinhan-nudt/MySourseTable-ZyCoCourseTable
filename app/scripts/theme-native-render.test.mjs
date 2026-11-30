import test from 'node:test'
import assert from 'node:assert/strict'
import { React, renderer, runtime, hooks, api, AppProvider, useApp, SettingsSheet, PageShell, THEMES } from './helpers/native-app.mjs'
const h = React.createElement
const waitBridge = () => new Promise(resolve => setTimeout(resolve, 25))

function descendants(node) {
  return [node, ...Array.from(node.childNodes || []).flatMap(descendants)]
}
function fixture() {
  api.storage.clear(); api.tabStyles.length = 0
  const container = runtime.document.createElement('view')
  const patches = []
  const root = renderer.createRoot(container)
  let current
  function Probe({ name, settings = false }) {
    current = useApp()
    return h('root', { id: name + '-page' }, h(PageShell, null,
      h('view', { id: name, 'data-theme': current.themeKey, style: { color: current.theme.primary } }),
      settings ? h(SettingsSheet, { show: true, onClose: () => {} }) : null))
  }
  // Keep child elements identical between provider updates, as Taro's AppWrapper does.
  const pages = h(React.Fragment, null, h(Probe, { name: 'current', settings: true }), h(Probe, { name: 'cached' }))
  renderer.flushSync(() => root.render(h(AppProvider, null, pages)))
  for (const page of ['current', 'cached']) {
    runtime.document.getElementById(page + '-page').ctx = { setData: (patch, done) => { patches.push({ page, patch }); if (done) done() } }
  }
  return {
    container, patches,
    app: () => current,
    find: id => descendants(container).find(node => node.id === id),
    cards: () => descendants(container).filter(node => String(node.className).split(' ').includes('theme-card')),
    close: async () => { renderer.flushSync(() => root.unmount()); await waitBridge() }
  }
}

function tap(node) {
  const event = runtime.createEvent({ type: 'tap', timeStamp: Date.now(), target: { id: node.id, dataset: {} }, currentTarget: { id: node.id, dataset: {} }, detail: {} }, node)
  hooks.call('dispatchTaroEvent', event, node)
}

test('native theme tap updates current and cached pages before returning, without a page-show event', async () => {
  const view = fixture()
  try {
    await waitBridge()
    view.patches.length = 0
    const cards = view.cards()
    assert.equal(cards.length, 4)
    tap(cards[1])
    assert.equal(view.find('current').getAttribute('data-theme'), 'hailan')
    assert.equal(view.find('cached').getAttribute('data-theme'), 'hailan')
    assert.equal(view.find('current').style.color, THEMES.hailan.primary)
    assert.equal(view.cards().filter(node => node.className.includes(' on')).length, 1)
    assert.ok(view.cards()[1].className.includes(' on'))
    assert.equal(view.cards()[1].style.borderColor, THEMES.hailan.primary)
    assert.equal(view.cards()[0].style.borderColor, '')
    const markers = descendants(view.container).filter(node => node.className === 'theme-current' && node.textContent === '当前')
    assert.equal(markers.length, 1)
    assert.equal(api.tabStyles.at(-1).selectedColor, THEMES.hailan.primary)
    await waitBridge()
    assert.ok(view.patches.length > 0, 'native setData is scheduled without navigation')
    for (const page of ['current', 'cached']) assert.ok(JSON.stringify(view.patches.filter(item => item.page === page)).includes(THEMES.hailan.primary), page + ' native bridge receives the new color')
  } finally { await view.close() }
})

test('rapid native selections retain the final theme and a single visible selection marker', async () => {
  const view = fixture()
  try {
    tap(view.cards()[2]); tap(view.cards()[3]); tap(view.cards()[1])
    assert.equal(view.find('current').getAttribute('data-theme'), 'hailan')
    assert.equal(view.find('cached').getAttribute('data-theme'), 'hailan')
    assert.equal(view.cards().filter(node => node.className.includes(' on')).length, 1)
    assert.ok(view.cards()[1].className.includes(' on'))
    assert.equal(api.tabStyles.at(-1).selectedColor, THEMES.hailan.primary)
    for (const index of [0, 2, 3]) assert.equal(view.cards()[index].style.borderColor, '')
  } finally { await view.close() }
})

test('background and theme changes remain atomic across mounted native pages', async () => {
  const view = fixture()
  try {
    view.app().setBackground({ mode: 'image', url: 'wxfile://persisted-background', cardAlpha: .75 })
    tap(view.cards()[2])
    const roots = descendants(view.container).filter(node => String(node.className).split(' ').includes('page-root'))
    assert.equal(roots.length, 2)
    roots.forEach(node => {
      assert.ok(node.className.includes('theme-nuanxing'))
      assert.ok(node.className.includes('has-wallpaper'))
      assert.ok(node.style.backgroundImage.includes('wxfile://persisted-background'))
    })
    assert.equal(view.app().cardAlpha, .75)
  } finally { await view.close() }
})
