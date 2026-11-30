// Uses the installed, pinned Taro runtime; no browser, build or new package is required.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
for (const flag of ['ENABLE_INNER_HTML', 'ENABLE_ADJACENT_HTML', 'ENABLE_CLONE_NODE', 'ENABLE_CONTAINS', 'ENABLE_SIZE_APIS', 'ENABLE_TEMPLATE_CONTENT', 'ENABLE_MUTATION_OBSERVER']) globalThis[flag] = false
const { TaroRootElement, TaroElement } = require('../node_modules/@tarojs/runtime/dist/index.cjs.js')

function fixture() {
  const root = new TaroRootElement()
  const appearance = new TaroElement()
  appearance.nodeName = 'view'
  appearance.style.setProperty('background-image', 'url("large-background-' + 'a'.repeat(5000) + '")')
  const motion = new TaroElement()
  motion.nodeName = 'view'
  appearance.appendChild(motion)
  root.appendChild(appearance)
  root.updatePayloads = []
  return { root, appearance, motion }
}

test('native motion writes enqueue only the short motion style, never the background', () => {
  const { root, motion } = fixture()
  motion.style.setProperty('--tab-drag-transition', 'transform 28ms linear')
  motion.style.setProperty('--tab-drag-transform', 'translate3d(20px,0,0)')
  assert.ok(root.updatePayloads.length > 0)
  for (const update of root.updatePayloads) {
    assert.equal(update.path, 'root.cn.[0].cn.[0].st')
    assert.ok(update.value.length < 140)
    assert.equal(update.value.includes('large-background'), false)
  }
  root.updatePayloads = []
  motion.style.setProperty('--tab-drag-transition', 'transform 28ms linear')
  motion.style.setProperty('--tab-drag-transform', 'translate3d(25px,0,0)')
  assert.equal(root.updatePayloads.length, 1)
})

test('resetting CSS variables to empty removes native motion and enqueues a reset', () => {
  const { root, motion } = fixture()
  motion.style.setProperty('--tab-drag-transition', 'transform 28ms linear')
  motion.style.setProperty('--tab-drag-transform', 'translate3d(20px,0,0)')
  root.updatePayloads = []
  motion.style.setProperty('--tab-drag-transition', '')
  motion.style.setProperty('--tab-drag-transform', '')
  assert.equal(motion.style.cssText, '')
  assert.equal(root.updatePayloads[root.updatePayloads.length - 1].value, '')
})
