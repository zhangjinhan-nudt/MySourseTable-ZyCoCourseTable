import test from 'node:test'
import assert from 'node:assert/strict'
import { currentWeatherEffect, weatherEffectFor } from '../src/utils/weatherEffect.ts'

test('all supported weather conditions select the corresponding scene', () => {
  for (const code of [0, 1]) assert.equal(weatherEffectFor(code), 'sun')
  for (const code of [2, 3, 45, 48]) assert.equal(weatherEffectFor(code), 'cloud')
  for (const code of [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]) assert.equal(weatherEffectFor(code), 'rain')
  for (const code of [71, 73, 75, 77, 85, 86]) assert.equal(weatherEffectFor(code), 'snow')
})
test('unknown weather never falls back to seasonal snow', () => {
  for (const code of [-1, 4, 999, NaN, undefined]) assert.equal(weatherEffectFor(code), 'none')
  assert.equal(currentWeatherEffect(null, new Date()), 'none')
})
test('only the current local day supplies the active weather scene', () => {
  const now = new Date(2026, 10, 30, 12)
  const sameDay = new Date(2026, 10, 30, 10).toISOString()
  assert.equal(currentWeatherEffect({ code: 61, fetchedAt: sameDay }, now), 'rain')
  for (const fetchedAt of [new Date(2026, 10, 29, 23).toISOString(), new Date(2026, 11, 1, 1).toISOString(), 'invalid']) {
    assert.equal(currentWeatherEffect({ code: 71, fetchedAt }, now), 'none')
  }
})
test('a same-day refresh can replace snow with sunshine immediately', () => {
  const now = new Date(2026, 10, 30, 12)
  const fetchedAt = now.toISOString()
  assert.equal(currentWeatherEffect({ code: 73, fetchedAt }, now), 'snow')
  assert.equal(currentWeatherEffect({ code: 0, fetchedAt }, now), 'sun')
  assert.equal(currentWeatherEffect(null, now), 'none')
})
