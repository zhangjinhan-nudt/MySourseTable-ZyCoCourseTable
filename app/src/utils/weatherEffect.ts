export type WeatherEffect = 'none' | 'rain' | 'snow' | 'sun' | 'cloud'

/** Open-Meteo 的 WMO 实况天气代码；未知数据不推测天气。 */
export function weatherEffectFor(code: number): WeatherEffect {
  if ([0, 1].includes(code)) return 'sun'
  if ([2, 3, 45, 48].includes(code)) return 'cloud'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow'
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) return 'rain'
  return 'none'
}

/** 跨日缓存仍可在天气卡中标明时间，但不拿昨天的数据渲染今日动效。 */
export function currentWeatherEffect(weather: { code: number; fetchedAt: string } | null, now: Date): WeatherEffect {
  if (!weather) return 'none'
  const updated = new Date(weather.fetchedAt)
  if (!Number.isFinite(updated.getTime()) || updated.getTime() > now.getTime() + 60000) return 'none'
  if (updated.getFullYear() !== now.getFullYear() || updated.getMonth() !== now.getMonth() || updated.getDate() !== now.getDate()) return 'none'
  return weatherEffectFor(weather.code)
}
