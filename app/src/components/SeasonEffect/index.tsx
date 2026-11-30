import { useMemo } from 'react'
import { View, Image } from '@tarojs/components'
import type { WeatherEffect } from '../../utils/weatherEffect'
import snowflakeImg from '../../assets/icons/snowflake.png'
import './index.scss'

interface Props { effect: WeatherEffect; active: boolean }

/** 动效与天气卡共用实况数据；隐藏页面不渲染持续动画。 */
export default function SeasonEffect({ effect, active }: Props) {
  const particles = useMemo(() => Array.from({ length: 24 }, (_, i) => ({
    left: (i * 41.7 + 5) % 100,
    size: 10 + (i * 7) % 15,
    duration: 8 + (i * 3) % 7,
    delay: -((i * 1.7) % 14),
    opacity: 0.5 + (i % 5) * 0.1
  })), [])

  if (!active || effect === 'none') return null
  return <View key={effect} className={'fx-layer weather-fx weather-fx--' + effect} aria-hidden>
    {effect === 'rain' ? particles.map((p, i) => <View key={i} className='fx-rain' style={{
      left: p.left + '%', height: (17 + i % 4 * 5) + 'px', opacity: p.opacity * 0.65,
      animationDuration: (1.3 + i % 5 * 0.18) + 's', animationDelay: p.delay + 's'
    }} />) : null}
    {effect === 'snow' ? particles.map((p, i) => <View key={i} className='fx-snow-track' style={{
      left: p.left + '%', width: p.size + 'px', height: p.size + 'px', opacity: p.opacity,
      animationDuration: p.duration + 's', animationDelay: p.delay + 's'
    }}><Image className='fx-snow' src={snowflakeImg} style={{ animationDuration: (3 + i % 3) + 's', animationDelay: p.delay + 's' }} /></View>) : null}
    {effect === 'sun' ? <>
      <View className='fx-sun-halo' />
      <View className='fx-sun-ray fx-sun-ray--wide' />
      <View className='fx-sun-ray fx-sun-ray--thin' />
    </> : null}
    {effect === 'cloud' ? <>
      <View className='fx-cloud-veil' />
      <View className='fx-cloud fx-cloud--near' />
      <View className='fx-cloud fx-cloud--far' />
    </> : null}
  </View>
}
