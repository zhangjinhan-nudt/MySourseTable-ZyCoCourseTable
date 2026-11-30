import test from 'node:test'
import assert from 'node:assert/strict'
import { loginWechat, sessionFor, logout } from './auth.mjs'
import { normalizeWeather, weatherReminders, getWeather, searchCities } from './weather.mjs'

test('real login exchange uses code; session never exposes WeChat secret or session key', async () => {
  const response = await loginWechat('sample-code', async url => {
    const q = new URL(url).searchParams
    assert.equal(q.get('js_code'), 'sample-code')
    assert.equal(q.get('appid'), 'test-app')
    return { ok: true, json: async () => ({ openid: 'test-openid', session_key: 'test-private-session' }) }
  }, { WECHAT_APP_SECRET: 'test-only-secret', WECHAT_APP_ID: 'test-app' })
  assert.equal(response.token.length, 64)
  assert.deepEqual(Object.keys(response.user), ['id'])
  assert.equal(JSON.stringify(response).includes('test-private'), false)
  assert.deepEqual(sessionFor('Bearer ' + response.token).user, response.user)
  logout('Bearer ' + response.token)
  assert.throws(() => sessionFor('Bearer ' + response.token))
})
test('missing configuration and rejected WeChat codes never authenticate', async () => {
  await assert.rejects(loginWechat('sample-code', fetch, {}), /尚未配置/)
  await assert.rejects(loginWechat('sample-code', () => assert.fail('missing AppID must not call WeChat'), { WECHAT_APP_SECRET: 'test' }), /尚未配置/)
  await assert.rejects(loginWechat('sample-code', async () => ({ ok: true, json: async () => ({ errcode: 40029 }) }), { WECHAT_APP_ID: 'test-app', WECHAT_APP_SECRET: 'test' }), /验证失败/)
  await assert.rejects(loginWechat('', fetch, {}), /凭证无效/)
})
const forecast = { current: { temperature_2m: 14, apparent_temperature: 12, weather_code: 63, wind_speed_10m: 38 }, daily: { temperature_2m_max: [19], temperature_2m_min: [4], precipitation_probability_max: [90] } }
test('local weather generates umbrella, warmth and wind reminders from actual forecast', () => {
  const weather = normalizeWeather(forecast, '长沙')
  assert.equal(weather.city, '长沙')
  assert.equal(weather.desc, '中雨')
  assert.ok(weather.reminders.some(r => r.includes('带伞')))
  assert.ok(weather.reminders.some(r => r.includes('保暖')))
  assert.ok(weather.reminders.some(r => r.includes('风力')))
  assert.ok(weatherReminders({ code: 73, low: -2, high: 4, rainProbability: 0, wind: 5 }).some(r => r.includes('降雪')))
  assert.throws(() => normalizeWeather({ current: {}, daily: {} }))
})
test('weather rounds coordinates before upstream request and rejects invalid location', async () => {
  let upstream
  const result = await getWeather(new URLSearchParams({ latitude: '28.123456', longitude: '112.987654', label: '当前位置' }), async url => { upstream = new URL(url); return { ok: true, json: async () => forecast } })
  assert.equal(upstream.searchParams.get('latitude'), '28.12')
  assert.equal(upstream.searchParams.get('longitude'), '112.99')
  assert.equal(result.city, '当前位置')
  await assert.rejects(getWeather(new URLSearchParams({ latitude: '1000', longitude: '20' })), /无效/)
  await assert.rejects(getWeather(new URLSearchParams()), /无效/)
})
test('manual city search preserves region and coordinates without guessing a city', async () => {
  const result = await searchCities('长沙', async () => ({ ok: true, json: async () => ({ results: [{ id: 1, name: '长沙', admin1: '湖南', country: '中国', latitude: 28.2, longitude: 112.9 }] }) }))
  assert.equal(result.items[0].region, '湖南')
  assert.deepEqual(await searchCities('不存在', async () => ({ ok: true, json: async () => ({}) })), { items: [] })
})
