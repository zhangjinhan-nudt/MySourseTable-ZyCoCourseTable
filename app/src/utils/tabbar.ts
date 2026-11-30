import Taro from '@tarojs/taro'

import { THEMES } from '../constants'

import scheduleGray from '../assets/tabbar/schedule.png'
import tableGray from '../assets/tabbar/table.png'
import statsGray from '../assets/tabbar/stats.png'
import mineGray from '../assets/tabbar/mine.png'

import scheduleOnQingdai from '../assets/tabbar/schedule_on_qingdai.png'
import tableOnQingdai from '../assets/tabbar/table_on_qingdai.png'
import statsOnQingdai from '../assets/tabbar/stats_on_qingdai.png'
import mineOnQingdai from '../assets/tabbar/mine_on_qingdai.png'

import scheduleOnHailan from '../assets/tabbar/schedule_on_hailan.png'
import tableOnHailan from '../assets/tabbar/table_on_hailan.png'
import statsOnHailan from '../assets/tabbar/stats_on_hailan.png'
import mineOnHailan from '../assets/tabbar/mine_on_hailan.png'

import scheduleOnNuanxing from '../assets/tabbar/schedule_on_nuanxing.png'
import tableOnNuanxing from '../assets/tabbar/table_on_nuanxing.png'
import statsOnNuanxing from '../assets/tabbar/stats_on_nuanxing.png'
import mineOnNuanxing from '../assets/tabbar/mine_on_nuanxing.png'

import scheduleOnMoye from '../assets/tabbar/schedule_on_moye.png'
import tableOnMoye from '../assets/tabbar/table_on_moye.png'
import statsOnMoye from '../assets/tabbar/stats_on_moye.png'
import mineOnMoye from '../assets/tabbar/mine_on_moye.png'

// 顺序必须与 app.config.ts 中 tabBar.list 一致
const NORMAL = [scheduleGray, tableGray, statsGray, mineGray]

const ACTIVE: Record<string, string[]> = {
  qingdai: [scheduleOnQingdai, tableOnQingdai, statsOnQingdai, mineOnQingdai],
  hailan: [scheduleOnHailan, tableOnHailan, statsOnHailan, mineOnHailan],
  nuanxing: [scheduleOnNuanxing, tableOnNuanxing, statsOnNuanxing, mineOnNuanxing],
  moye: [scheduleOnMoye, tableOnMoye, statsOnMoye, mineOnMoye]
}

let latestTheme = 'qingdai'
let h5TabBar: HTMLElement | null = null
let observer: MutationObserver | null = null
let stopWatching: (() => void) | null = null

function publishTheme(themeKey: string) {
  const t = THEMES[themeKey]
  if (!t) return
  try {
    Taro.setTabBarStyle({
      backgroundColor: t.surface,
      color: t.textSub,
      selectedColor: t.primary,
      borderStyle: 'black'
    }).catch(() => {})
    const active = ACTIVE[themeKey] || ACTIVE.qingdai
    active.forEach((icon, i) => {
      Taro.setTabBarItem({ index: i, iconPath: NORMAL[i], selectedIconPath: icon }).catch(() => {})
    })
  } catch (e) {
    // 平台不支持时静默降级
  }
}

/** 原生直接更新；H5 等待 Taro tabbar 完成事件注册，避免首屏更新被丢弃。 */
export function applyTabBarTheme(themeKey: string) {
  if (!THEMES[themeKey]) return
  latestTheme = themeKey
  if (process.env.TARO_ENV !== 'h5' || h5TabBar) publishTheme(themeKey)
}

export function watchTabBarTheme(): () => void {
  if (process.env.TARO_ENV !== 'h5') return () => {}
  if (stopWatching) return stopWatching
  let stopped = false
  let candidate: HTMLElement | null = null
  const findTabBar = () => {
    const element = document.querySelector('taro-tabbar') as (HTMLElement & { componentOnReady?: () => Promise<HTMLElement> }) | null
    if (element === candidate) return
    candidate = element; h5TabBar = null
    if (!element) return
    const ready = (typeof customElements !== 'undefined' ? customElements.whenDefined('taro-tabbar') : Promise.resolve())
      .then(() => typeof element.componentOnReady === 'function' ? element.componentOnReady() : element)
    ready.then(() => {
      if (!stopped && candidate === element && element.isConnected) { h5TabBar = element; publishTheme(latestTheme) }
    }).catch(() => {})
  }
  // 主题图标很小，提前进入图片缓存；不访问或挂载未打开的页面。
  NORMAL.concat(...Object.keys(ACTIVE).map(key => ACTIVE[key])).forEach(source => { const image = new Image(); image.src = source })
  findTabBar()
  observer = new MutationObserver(findTabBar)
  observer.observe(document.documentElement, { childList: true, subtree: true })
  stopWatching = () => {
    stopped = true
    if (observer) observer.disconnect()
    observer = null; h5TabBar = null; stopWatching = null
  }
  return stopWatching
}
