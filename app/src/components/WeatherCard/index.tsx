import { useEffect, useRef, useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import { useDidHide, useDidShow } from '@tarojs/taro'
import Sheet from '../Sheet'
import { cacheWeather, cachedWeather, fetchWeather, hasLocationPermission, locateWeather, saveWeatherPreference, searchWeatherCities, weatherPreference } from '../../utils/weather'
import type { WeatherCity, WeatherInfo, WeatherPreference } from '../../utils/weather'
import './index.scss'

const samePlace = (a: WeatherPreference | null, b: WeatherPreference | null) => JSON.stringify(a) === JSON.stringify(b)
export default function WeatherCard({ onSheetChange, onWeatherChange }: { onSheetChange?: (open: boolean) => void; onWeatherChange?: (value: WeatherInfo | null) => void }) {
  const [preference, setPreference] = useState<WeatherPreference | null>(weatherPreference)
  const [weather, setWeather] = useState<WeatherInfo | null>(() => {
    const saved = cachedWeather()
    return saved && samePlace(saved.preference, weatherPreference()) ? saved.value : null
  })
  const [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(true)
  const [error, setError] = useState('')
  const [citySheet, setCitySheet] = useState(false)
  const [query, setQuery] = useState('')
  const [cities, setCities] = useState<WeatherCity[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [searched, setSearched] = useState(false)
  const requestId = useRef(0)
  const searchId = useRef(0)
  const busyRef = useRef(false)
  const preferenceRef = useRef(preference)
  const updatedRef = useRef(0)
  preferenceRef.current = preference
  useEffect(() => { if (onWeatherChange) onWeatherChange(weather) }, [weather, onWeatherChange])
  useEffect(() => { if (onSheetChange) onSheetChange(citySheet) }, [citySheet, onSheetChange])
  useEffect(() => () => { requestId.current++; searchId.current++; if (onSheetChange) onSheetChange(false) }, [])

  const update = async (next: WeatherPreference, explicit: boolean) => {
    const id = ++requestId.current
    busyRef.current = true; setBusy(true); setError('')
    if (!samePlace(preferenceRef.current, next)) setWeather(null)
    try {
      if (next.mode === 'location' && !explicit && !(await hasLocationPermission())) throw new Error('定位权限未开启。点击开启本地天气，或手动选择城市。')
      const value = next.mode === 'city' && next.city
        ? await fetchWeather(next.city.latitude, next.city.longitude, next.city.name)
        : await locateWeather()
      if (id !== requestId.current) return
      setWeather(value); setPreference(next); preferenceRef.current = next; updatedRef.current = Date.now()
      cacheWeather(value, next)
      try { saveWeatherPreference(next) } catch (_) { setError('天气已更新，本机暂时无法保存天气偏好。') }
    } catch (failure) {
      if (id === requestId.current) setError(failure instanceof Error ? failure.message : '天气更新失败，请稍后重试')
    } finally {
      if (id === requestId.current) { setBusy(false); busyRef.current = false }
    }
  }
  const autoUpdate = () => {
    const selected = preferenceRef.current
    if (selected && !busyRef.current && Date.now() - updatedRef.current > 15 * 60000) update(selected, false)
  }
  useDidShow(() => { setVisible(true); autoUpdate() })
  useDidHide(() => setVisible(false))
  useEffect(() => {
    if (!visible) return
    autoUpdate()
    // 分钟级检查，成功取数后至少间隔 15 分钟，避免首次请求耗时使刷新跳过一轮。
    const timer = setInterval(autoUpdate, 60000)
    return () => clearInterval(timer)
  }, [visible])
  const disable = () => {
    requestId.current++; busyRef.current = false; setBusy(false); setPreference(null); preferenceRef.current = null; setWeather(null); setError(''); setCitySheet(false)
    try { saveWeatherPreference(null) } catch (_) { setError('本机暂时无法保存偏好，请稍后重试') }
  }
  const search = async () => {
    if (!query.trim() || searching) return
    const id = ++searchId.current
    setSearching(true); setSearchError(''); setSearched(false)
    try {
      const response = await searchWeatherCities(query)
      if (id === searchId.current) { setCities(response.items); setSearched(true) }
    } catch (failure) { if (id === searchId.current) setSearchError(failure instanceof Error ? failure.message : '城市搜索失败') }
    finally { if (id === searchId.current) setSearching(false) }
  }
  const chooseCity = (city: WeatherCity) => { setCitySheet(false); update({ mode: 'city', city }, true) }
  const fetched = weather ? new Date(weather.fetchedAt) : null
  const fetchedLabel = fetched ? (fetched.getMonth() + 1) + '/' + fetched.getDate() + ' ' + ('0' + fetched.getHours()).slice(-2) + ':' + ('0' + fetched.getMinutes()).slice(-2) : ''
  return <>
    <View className='card weather-card'>
      <View className='weather-heading'><Text className='card-title'>当地天气</Text><View className='weather-link' onClick={() => setCitySheet(true)}>{preference ? '切换地区' : '选择城市'}</View></View>
      {weather ? <>
        <View className='weather-hero'><View><Text className='weather-place'>{weather.city} · {preference && preference.mode === 'city' ? '手动选择' : '定位地区'}</Text><View className='weather-temperature'><Text>{weather.temp}°</Text><View className='weather-description'><Text>{weather.desc}</Text><Text>{weather.low}° / {weather.high}°</Text></View></View></View><View className={'weather-orb weather-code-' + (weather.code >= 51 ? 'rain' : 'fair')}><View className='weather-orb-center' /></View></View>
        <View className='weather-facts'><View><Text>降水概率</Text><Text>{typeof weather.rainProbability === 'number' ? weather.rainProbability + '%' : '暂无'}</Text></View><View><Text>风速</Text><Text>{weather.wind} km/h</Text></View>{typeof weather.feelsLike === 'number' ? <View><Text>体感</Text><Text>{weather.feelsLike}°</Text></View> : null}</View>
        <View className='weather-reminders'>{weather.reminders.map((reminder, i) => <View className='weather-reminder' key={i}><View className='weather-reminder-dot' /><Text>{reminder}</Text></View>)}</View>
        <View className='weather-footer'><Text>{weather.source} · {fetchedLabel}</Text><View className='weather-link' onClick={() => !busy && preference && update(preference, true)}>{busy ? '更新中…' : '刷新'}</View></View>
      </> : <View className='weather-onboarding'><Text className='weather-empty-title'>{busy ? '正在获取当地天气' : '把天气与出行提醒带进日程'}</Text><Text className='weather-empty-copy'>开启后申请当前位置，用于查询当地天气和带伞、温差与风力提醒。也可手动选城，无需定位。</Text><View className={'weather-enable' + (busy ? ' busy' : '')} onClick={() => !busy && update({ mode: 'location' }, true)}>{busy ? '获取中…' : '开启本地天气'}</View></View>}
      {error ? <Text className='weather-error'>{error}{weather ? ' 当前显示上次天气，请留意更新时间。' : ''}</Text> : null}
    </View>
    <Sheet show={citySheet} title='选择天气地区' onClose={() => setCitySheet(false)}>
      <Text className='weather-editor-copy'>选择城市只查询该城市天气，不读取你的位置。</Text>
      <View className='weather-search-row'><Input className='weather-city-input' value={query} maxlength={60} placeholder='输入城市名称，如杭州' onInput={event => { setQuery(event.detail.value); setSearched(false); setCities([]); setSearchError(''); searchId.current++; setSearching(false) }} confirmType='search' onConfirm={search} /><View className='weather-search-button' onClick={search}>{searching ? '搜索中' : '搜索'}</View></View>
      {searchError ? <Text className='weather-error'>{searchError}</Text> : null}
      {searched && !cities.length ? <Text className='weather-editor-copy'>没有找到该城市，试试城市全名或英文名称。</Text> : null}
      {cities.map(city => <View className='weather-city-option' key={city.id} onClick={() => chooseCity(city)}><Text>{city.name}</Text><Text>{[city.region, city.country].filter(Boolean).join(' · ')}</Text></View>)}
      <View className='weather-location-option' onClick={() => { setCitySheet(false); update({ mode: 'location' }, true) }}>使用当前位置</View>
      {preference ? <View className='weather-disable' onClick={disable}>关闭天气与自动更新</View> : null}
    </Sheet>
  </>
}
