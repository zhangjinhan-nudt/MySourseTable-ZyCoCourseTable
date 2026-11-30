import Taro from '@tarojs/taro'

export interface WeatherInfo {
  temp: number
  desc: string
  city: string
  code: number
  feelsLike?: number
  low: number
  high: number
  rainProbability: number | null
  wind: number
  reminders: string[]
  fetchedAt: string
  source: string
}
export interface WeatherCity { id: string | number; name: string; region: string; country: string; latitude: number; longitude: number }
export interface WeatherPreference { mode: 'location' | 'city'; city?: WeatherCity }
const PREFERENCE_KEY = 'weather-preference:v1'
const CACHE_KEY = 'weather-cache:v1'
export function weatherPreference(): WeatherPreference | null {
  try {
    const value = Taro.getStorageSync(PREFERENCE_KEY)
    return value && (value.mode === 'location' || (value.mode === 'city' && value.city)) ? value : null
  } catch (_) { return null }
}
export function saveWeatherPreference(value: WeatherPreference | null) {
  if (value) Taro.setStorageSync(PREFERENCE_KEY, value)
  else { Taro.removeStorageSync(PREFERENCE_KEY); Taro.removeStorageSync(CACHE_KEY) }
}
export function cachedWeather(): { value: WeatherInfo; preference: WeatherPreference } | null {
  try {
    const value = Taro.getStorageSync(CACHE_KEY)
    return value && value.value && Number.isFinite(value.value.temp) && value.preference ? value : null
  } catch (_) { return null }
}
export function cacheWeather(value: WeatherInfo, preference: WeatherPreference) {
  try { Taro.setStorageSync(CACHE_KEY, { value, preference }) } catch (_) { /* 缓存失败不影响当前天气 */ }
}
async function request<T>(path: string): Promise<T> {
  if (!SERVICE_BASE_URL) throw new Error('天气服务尚未连接')
  try {
    const response = await Taro.request<T & { error?: string }>({ url: SERVICE_BASE_URL + path, timeout: 20000 })
    if (response.statusCode !== 200) throw new Error((response.data && response.data.error) || '天气服务暂时不可用')
    return response.data
  } catch (error) {
    if (error instanceof Error) throw error
    throw new Error('天气服务连接失败，请稍后重试')
  }
}
export async function fetchWeather(latitude: number, longitude: number, label: string): Promise<WeatherInfo> {
  const value = await request<WeatherInfo>('/api/weather?latitude=' + latitude + '&longitude=' + longitude + '&label=' + encodeURIComponent(label))
  if (!Number.isFinite(value.temp) || !Array.isArray(value.reminders)) throw new Error('天气数据不完整，请稍后刷新')
  return value
}
export const searchWeatherCities = (query: string) => request<{ items: WeatherCity[] }>('/api/weather/cities?q=' + encodeURIComponent(query.trim()))

/** 仅用于此前已同意的自动刷新；未知或已撤回权限时绝不主动弹出授权。 */
export async function hasLocationPermission(): Promise<boolean> {
  try {
    if (process.env.TARO_ENV === 'h5') {
      if (!navigator.permissions) return false
      return (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted'
    }
    const setting = await Taro.getSetting()
    return setting.authSetting['scope.userLocation'] === true
  } catch (_) { return false }
}
export async function locateWeather(): Promise<WeatherInfo> {
  try {
    const location = await Taro.getLocation({ type: 'wgs84' })
    return await fetchWeather(location.latitude, location.longitude, '当前位置')
  } catch (error) {
    if (error instanceof Error) throw error
    throw new Error('未能获取位置。你可以手动选择城市，或在系统设置中开启定位权限。')
  }
}
