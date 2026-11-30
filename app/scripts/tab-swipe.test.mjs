// Run with Node 22.18+: node --test scripts/tab-swipe.test.mjs (no package installation).
import test from 'node:test'
import assert from 'node:assert/strict'
import { tabSwipeArrivalDirection, tabSwipeTarget, tabSwipeBlockedTarget, tabSwipeOffset, tabSwipeShouldCancel, tabSwipeStartAction } from '../src/utils/tabSwipe.ts'

test('right swipe goes to the tab on the right', () => {
  assert.equal(tabSwipeTarget(0, 110, 6, 220), 1)
})
test('left swipe goes to the tab on the left', () => {
  assert.equal(tabSwipeTarget(2, -110, 6, 220), 1)
})
test('first and last tab do not wrap', () => {
  assert.equal(tabSwipeTarget(0, -110, 0, 220), null)
  assert.equal(tabSwipeTarget(3, 110, 0, 220), null)
})
test('a tap or short movement does not switch tabs', () => {
  assert.equal(tabSwipeTarget(1, 12, 3, 180), null)
})
test('a diagonal scroll does not switch tabs', () => {
  assert.equal(tabSwipeTarget(1, 100, 90, 250), null)
})
test('a long hold is not treated as a swipe', () => {
  assert.equal(tabSwipeTarget(1, 100, 0, 1200), null)
})
test('vertical scrolling and multitouch cancel the gesture', () => {
  assert.equal(tabSwipeShouldCancel(6, 32, 1), true)
  assert.equal(tabSwipeShouldCancel(100, 0, 2), true)
  assert.equal(tabSwipeShouldCancel(100, 4, 1), false)
})
test('malformed input never produces a navigation target', () => {
  assert.equal(tabSwipeTarget(1, NaN, 0, 200), null)
  assert.equal(tabSwipeTarget(1.5, 100, 0, 200), null)
  assert.equal(tabSwipeTarget(-1, 100, 0, 200), null)
})
test('native nodes are recognized without event.target.tagName', () => {
  assert.equal(tabSwipeBlockedTarget({ nodeName: 'slider' }), true)
  assert.equal(tabSwipeBlockedTarget({ nodeName: 'input' }), true)
  assert.equal(tabSwipeBlockedTarget({ nodeName: 'view' }), false)
})
test('a child of an interactive control does not navigate', () => {
  assert.equal(tabSwipeBlockedTarget({ nodeName: 'span', parentNode: { nodeName: 'taro-slider-core' } }), true)
  assert.equal(tabSwipeBlockedTarget({ nodeName: 'span', parentNode: { nodeName: 'view', dataset: { noTabSwipe: true } } }), true)
})
test('horizontal scroll containers keep their gestures', () => {
  assert.equal(tabSwipeBlockedTarget({ nodeName: 'text', parentNode: { nodeName: 'scroll-view', props: { scrollX: true } } }), true)
  assert.equal(tabSwipeBlockedTarget({ nodeName: 'text', parentNode: { nodeName: 'scroll-view', props: { scrollX: false } } }), false)
  assert.equal(tabSwipeBlockedTarget({ nodeName: 'text', parentNode: { nodeName: 'scroll-view', props: { scrollY: true }, getAttribute: () => '', hasAttribute: () => false } }), false)
  assert.equal(tabSwipeBlockedTarget({ nodeName: 'text', parentNode: { nodeName: 'taro-scroll-view-core', getAttribute: () => '', hasAttribute: () => true } }), true)
})
test('unresolved native targets fail safely', () => {
  assert.equal(tabSwipeBlockedTarget(null), true)
})

test('content follows the finger in the user-defined direction', () => {
  assert.ok(tabSwipeOffset(1, 100, 375) > 0)
  assert.ok(tabSwipeOffset(1, -100, 375) < 0)
  assert.equal(tabSwipeOffset(1, 0, 375), 0)
})
test('drag feedback has resistance and never pulls the whole page away', () => {
  const short = tabSwipeOffset(1, 30, 375)
  const longer = tabSwipeOffset(1, 100, 375)
  assert.ok(short > 0 && short < 30)
  assert.ok(longer > short && longer < 100)
  assert.ok(tabSwipeOffset(1, 2000, 375) <= 375 * 0.18)
})
test('outward swipes at either end have stronger resistance', () => {
  assert.ok(Math.abs(tabSwipeOffset(0, -100, 375)) < Math.abs(tabSwipeOffset(1, -100, 375)))
  assert.ok(tabSwipeOffset(3, 100, 375) < tabSwipeOffset(2, 100, 375))
})
test('invalid drag measurements never move the page', () => {
  assert.equal(tabSwipeOffset(1, NaN, 375), 0)
  assert.equal(tabSwipeOffset(-1, 100, 375), 0)
  assert.ok(Number.isFinite(tabSwipeOffset(1, 100, NaN)))
})

test('adding a second finger rebounds an existing drag instead of losing it', () => {
  assert.equal(tabSwipeStartAction(1, false, false, false), 'start')
  assert.equal(tabSwipeStartAction(2, false, false, true), 'cancel')
  assert.equal(tabSwipeStartAction(2, false, false, false), 'ignore')
})
test('an open sheet cancels dragging while a confirmed navigation stays locked', () => {
  assert.equal(tabSwipeStartAction(1, true, false, true), 'cancel')
  assert.equal(tabSwipeStartAction(1, false, true, false), 'ignore')
  assert.equal(tabSwipeStartAction(2, false, true, true), 'ignore')
})

test('a normal tab click has no directional entrance', () => {
  assert.equal(tabSwipeArrivalDirection(null, 1, 1000), 0)
  assert.equal(tabSwipeArrivalDirection(null, 3, 1000), 0)
})
test('only a fresh swipe intent for this target can animate its entrance', () => {
  assert.equal(tabSwipeArrivalDirection({ target: 1, direction: 1, at: 1000 }, 1, 1100), 1)
  assert.equal(tabSwipeArrivalDirection({ target: 0, direction: -1, at: 1000 }, 0, 1100), -1)
  assert.equal(tabSwipeArrivalDirection({ target: 1, direction: 1, at: 1000 }, 2, 1100), 0)
  assert.equal(tabSwipeArrivalDirection({ target: 1, direction: 1, at: 1000 }, 1, 2200), 0)
  assert.equal(tabSwipeArrivalDirection({ target: 1, direction: 1, at: 1000 }, 1, 900), 0)
})
