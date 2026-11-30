const WMO = { 0:'晴',1:'大部晴朗',2:'多云',3:'阴',45:'雾',48:'冻雾',51:'小毛雨',53:'毛雨',55:'大毛雨',56:'冻毛雨',57:'冻毛雨',61:'小雨',63:'中雨',65:'大雨',66:'冻雨',67:'冻雨',71:'小雪',73:'中雪',75:'大雪',77:'雪粒',80:'小阵雨',81:'阵雨',82:'强阵雨',85:'阵雪',86:'阵雪',95:'雷暴',96:'雷暴',99:'强雷暴' }
const cache = new Map()
export function weatherReminders({ code, low, high, rainProbability, wind }) {
  const reminders = []
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95 || rainProbability >= 40) reminders.push('今天可能有雨，出门记得带伞，给通勤多留一点时间。')
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) reminders.push('有降雪，注意路面湿滑，穿防滑鞋并注意保暖。')
  if (code >= 95) reminders.push('有雷暴天气，留意当地气象预警，减少户外停留。')
  if (low <= 5) reminders.push('最低温较低，早晚添衣，注意保暖。')
  else if (high - low >= 10) reminders.push('昼夜温差较大，建议带一件薄外套。')
  if (high >= 32) reminders.push('白天气温偏高，注意补水和防晒。')
  if (wind >= 35) reminders.push('风力较大，留意高空坠物，户外活动注意安全。')
  if (code === 45 || code === 48) reminders.push('能见度偏低，通勤时注意观察路况。')
  return reminders.length ? reminders : ['天气较平稳，可以结合课表安排通勤与户外休息。']
}
export function normalizeWeather(data, label = '当前位置') {
  const c = data.current; const d = data.daily
  if (!c || !d || !Number.isFinite(c.temperature_2m) || !Array.isArray(d.temperature_2m_max) || !Number.isFinite(d.temperature_2m_max[0]) || !Number.isFinite(d.temperature_2m_min?.[0])) throw new Error('天气数据不完整，请稍后刷新')
  const value = { temp: Math.round(c.temperature_2m), feelsLike: Number.isFinite(c.apparent_temperature) ? Math.round(c.apparent_temperature) : Math.round(c.temperature_2m), code: c.weather_code, desc: WMO[c.weather_code] || '天气数据更新中', city: String(label || '当前位置').slice(0, 80), low: Math.round(d.temperature_2m_min[0]), high: Math.round(d.temperature_2m_max[0]), rainProbability: d.precipitation_probability_max?.[0] ?? null, wind: Math.round(c.wind_speed_10m || 0), fetchedAt: new Date().toISOString(), source: 'Open-Meteo' }
  return { ...value, reminders: weatherReminders(value) }
}
async function json(url, fetcher) {
  let response
  try { response = await fetcher(url, { signal: AbortSignal.timeout(15000) }) } catch { throw new Error('天气服务暂时不可用，请稍后刷新') }
  if (!response.ok) throw new Error('天气服务暂时不可用，请稍后刷新')
  return response.json()
}
export async function getWeather(params, fetcher = fetch) {
  const latText = params.get('latitude'); const lonText = params.get('longitude')
  const lat = Number(latText); const lon = Number(lonText)
  if (!latText || !lonText || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('位置信息无效，请重新定位')
  // 城市级天气无需精确定位；上游只收到约一公里精度的坐标。
  const latitude = lat.toFixed(2); const longitude = lon.toFixed(2)
  const key = latitude + ':' + longitude
  let hit = cache.get(key)
  if (!hit || hit.expires < Date.now()) {
    const q = new URLSearchParams({ latitude, longitude, current:'temperature_2m,apparent_temperature,weather_code,wind_speed_10m', daily:'temperature_2m_max,temperature_2m_min,precipitation_probability_max', forecast_days:'1', timezone:'auto' })
    hit = { data: await json('https://api.open-meteo.com/v1/forecast?' + q, fetcher), expires: Date.now() + 600000 }
    normalizeWeather(hit.data)
    if (cache.size >= 100) cache.delete(cache.keys().next().value)
    cache.set(key, hit)
  }
  return normalizeWeather(hit.data, params.get('label') || params.get('city') || '当前位置')
}
export async function searchCities(query, fetcher = fetch) {
  if (typeof query !== 'string' || query.trim().length < 2 || query.length > 80) throw new Error('请输入至少两个字的城市名称')
  const name = query.trim()
  // GeoNames 的中文主城常登记为“长沙市”，直接搜“长沙”会先匹配多个同名乡镇。
  const names = /^[\u4e00-\u9fff]{2,8}$/.test(name) && !/[市县区州]$/.test(name) ? [name + '市', name] : [name]
  const results = await Promise.allSettled(names.map(async term => {
    const q = new URLSearchParams({ name: term, count:'20', language:'zh', format:'json' })
    return (await json('https://geocoding-api.open-meteo.com/v1/search?' + q, fetcher)).results || []
  }))
  if (results.every(r => r.status === 'rejected')) throw new Error('城市搜索暂时不可用，请重试')
  const merged = [...new Map(results.flatMap(r => r.status === 'fulfilled' ? r.value : []).map(c => [c.id, c])).values()]
  return { items: merged.filter(c => Number.isFinite(c.latitude) && Number.isFinite(c.longitude)).sort((a, b) => (b.population || 0) - (a.population || 0)).slice(0, 8).map(c => ({ id:c.id, name:c.name, region:c.admin1 || '', country:c.country || '', latitude:c.latitude, longitude:c.longitude })) }
}
