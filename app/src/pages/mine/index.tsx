import { useEffect, useState } from 'react'
import { View, Text, Image, ScrollView, Switch } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { useApp } from '../../store/AppContext'
import { getLayoutMetrics } from '../../utils/layout'
import SettingsSheet from '../../components/SettingsSheet'
import ProfileSheet from '../../components/ProfileSheet'
import PageShell from '../../components/PageShell'
import { loadProfile, loginWeChat, logoutWeChat, storedSession, verifySession } from '../../utils/auth'
import type { WechatSession } from '../../utils/auth'
import { Toast, useToast } from '../../components/Toast'

import slidersQingdai from '../../assets/icons/sliders_qingdai.png'
import slidersHailan from '../../assets/icons/sliders_hailan.png'
import slidersNuanxing from '../../assets/icons/sliders_nuanxing.png'
import slidersMoye from '../../assets/icons/sliders_moye.png'
import calendarQingdai from '../../assets/icons/calendar_mini_qingdai.png'
import calendarHailan from '../../assets/icons/calendar_mini_hailan.png'
import calendarNuanxing from '../../assets/icons/calendar_mini_nuanxing.png'
import calendarMoye from '../../assets/icons/calendar_mini_moye.png'
import clockQingdai from '../../assets/icons/clock_qingdai.png'
import clockHailan from '../../assets/icons/clock_hailan.png'
import clockNuanxing from '../../assets/icons/clock_nuanxing.png'
import clockMoye from '../../assets/icons/clock_moye.png'
import infoQingdai from '../../assets/icons/info_qingdai.png'
import infoHailan from '../../assets/icons/info_hailan.png'
import infoNuanxing from '../../assets/icons/info_nuanxing.png'
import infoMoye from '../../assets/icons/info_moye.png'
import chevronLight from '../../assets/icons/chevron_light.png'
import chevronDark from '../../assets/icons/chevron_dark.png'

import './index.scss'

const SLIDERS: Record<string, string> = {
  qingdai: slidersQingdai,
  hailan: slidersHailan,
  nuanxing: slidersNuanxing,
  moye: slidersMoye
}
const CALENDAR: Record<string, string> = {
  qingdai: calendarQingdai,
  hailan: calendarHailan,
  nuanxing: calendarNuanxing,
  moye: calendarMoye
}
const CLOCK: Record<string, string> = {
  qingdai: clockQingdai,
  hailan: clockHailan,
  nuanxing: clockNuanxing,
  moye: clockMoye
}
const INFO: Record<string, string> = {
  qingdai: infoQingdai,
  hailan: infoHailan,
  nuanxing: infoNuanxing,
  moye: infoMoye
}

export default function Mine() {
  const { themeKey, theme, isDark, toggleDark } = useApp()
  const toast = useToast()
  const [showSettings, setShowSettings] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [profile, setProfile] = useState(loadProfile)
  const [session, setSession] = useState<WechatSession | null>(null)
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [metrics] = useState(getLayoutMetrics)
  useEffect(() => {
    const saved = storedSession()
    if (!saved) return
    let alive = true
    setLoginBusy(true)
    verifySession(saved).then(value => { if (alive) setSession(value) })
      .catch(() => { if (alive) setLoginError('登录状态暂未确认，可重新登录；本机资料仍可使用。') })
      .finally(() => { if (alive) setLoginBusy(false) })
    return () => { alive = false }
  }, [])
  const login = async () => {
    if (loginBusy) return
    setLoginBusy(true); setLoginError('')
    try { setSession(await loginWeChat()); toast.show('微信登录成功') }
    catch (failure) { setLoginError(failure instanceof Error ? failure.message : '微信登录未完成，请重试') }
    finally { setLoginBusy(false) }
  }
  const logout = async () => {
    if (loginBusy) return
    setLoginBusy(true); setLoginError('')
    try { await logoutWeChat(session) }
    catch (_) { setLoginError('已退出本机登录；服务端连接暂时不可用。') }
    finally { setSession(null); setLoginBusy(false) }
  }

  const items = [
    { label: '个性化设置', icon: SLIDERS[themeKey] || SLIDERS.qingdai, action: 'appearance' },
    { label: '课表设置', icon: CALENDAR[themeKey] || CALENDAR.qingdai, action: 'settings' },
    { label: '课程管理', icon: CLOCK[themeKey] || CLOCK.qingdai, action: 'courses' },
    { label: '关于', icon: INFO[themeKey] || INFO.qingdai, action: 'about' }
  ]

  const onItem = (action: string) => {
    if (action === 'appearance') setShowSettings(true)
    else if (action === 'settings') Taro.navigateTo({ url: '/pages/settings/index' })
    else if (action === 'courses') Taro.navigateTo({ url: '/pages/courses/index' })
    else toast.show('智能课程表 · 课程、科研与日常安排')
  }

  return (
    <PageShell tabIndex={3} className='mine-page' swipeDisabled={showSettings || showProfile}>
      <View className='view-head' style={{ paddingTop: metrics.contentTop + 6 + 'px' }}>我的</View>
      <ScrollView scrollY className='mine-scroll'>
        <View className='card me-card'>
          <View
            className='avatar'
            onClick={() => setShowProfile(true)}
            style={{
              background: `linear-gradient(135deg, rgba(${theme.primaryRgb},.95), rgba(${theme.primaryRgb},.55))`
            }}
          >
            {profile.avatar ? <Image className='mine-avatar-image' src={profile.avatar} mode='aspectFill' /> : <Text className='avatar-txt'>{profile.nickname.slice(0, 1) || '我'}</Text>}
          </View>
          <View className='me-info' onClick={() => setShowProfile(true)}>
            <View className='me-name'>{profile.nickname || '设置你的昵称'}</View>
            <View className='me-sub'>{profile.signature || '让学习与研究保持自己的节奏'}</View>
            <Text className='mine-edit-profile'>编辑个人资料 ›</Text>
          </View>
          <View className='me-switch' onTouchStart={event => event.stopPropagation()}>
            <Text className='me-switch-label'>{isDark ? '夜间' : '日间'}</Text>
            <Switch checked={isDark} color={theme.primary} onChange={toggleDark} />
          </View>
        </View>

        <View className='card account-card'>
          <View className='account-heading'><Text className='account-title'>{session ? '已登录微信' : '微信账户'}</Text><Text className={'account-status' + (session ? ' connected' : '')}>{loginBusy ? '连接中' : session ? '已连接' : '游客模式'}</Text></View>
          <Text className='account-copy'>{session ? '微信身份已验证。个人资料与课表目前保存在本机。' : '登录后关联微信身份。你也可以继续使用游客模式，自定义头像和昵称。'}</Text>
          {process.env.TARO_ENV !== 'weapp' ? <Text className='account-platform-note'>微信登录请在微信小程序中使用，当前预览可编辑本机资料。</Text> : null}
          <View className={'account-action' + (loginBusy ? ' busy' : '')} onClick={session ? logout : login}>{loginBusy ? '请稍候…' : session ? '退出登录' : '微信登录'}</View>
          {loginError ? <Text className='account-error'>{loginError}</Text> : null}
        </View>

        <View className='card menu-card'>
          {items.map(it => (
            <View key={it.label} className='menu-item' onClick={() => onItem(it.action)}>
              <View className='mi-ico'>
                <Image className='icon-img-16' src={it.icon} />
              </View>
              <Text className='mi-label'>{it.label}</Text>
              <Image className='icon-img-15 chev' src={theme.dark ? chevronDark : chevronLight} />
            </View>
          ))}
        </View>
      </ScrollView>

      <SettingsSheet show={showSettings} onClose={() => setShowSettings(false)} />
      <ProfileSheet show={showProfile} profile={profile} onClose={() => setShowProfile(false)} onSaved={value => { setProfile(value); setShowProfile(false); toast.show('个人资料已保存') }} />
      <Toast text={toast.text} />
    </PageShell>
  )
}
