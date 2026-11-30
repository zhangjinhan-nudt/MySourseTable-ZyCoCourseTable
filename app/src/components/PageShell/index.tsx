import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { View } from '@tarojs/components'
import type { ITouchEvent } from '@tarojs/components'
import Taro, { useDidHide, useDidShow } from '@tarojs/taro'
import { document as taroDocument } from '@tarojs/runtime'
import { useApp } from '../../store/AppContext'
import { rgbaStr } from '../../utils/color'
import { TAB_ROUTES, tabSwipeArrivalDirection, tabSwipeBlockedTarget, tabSwipeOffset, tabSwipeShouldCancel, tabSwipeStartAction, tabSwipeTarget } from '../../utils/tabSwipe'
import type { TabSwipeArrival, TabSwipeNode } from '../../utils/tabSwipe'
import { applyTabBarTheme } from '../../utils/tabbar'
import { wallpaperGlassAlpha } from '../../utils/material'
import './index.scss'

let arrival: TabSwipeArrival | null = null
const isH5 = process.env.TARO_ENV === 'h5'
const prefersReducedMotion = () => isH5 && typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface PageShellProps {
  children: ReactNode
  className?: string
  tabIndex?: number
  swipeDisabled?: boolean
}

export default function PageShell({ children, className = '', tabIndex, swipeDisabled = false }: PageShellProps) {
  const { theme, themeKey, bgMode, bgUrl, cardAlpha } = useApp()
  const motionNode = useRef<any>(null)
  const gesture = useRef<{ x: number; y: number; width: number; started: number; tracking: boolean } | null>(null)
  const navigating = useRef(false)
  const alive = useRef(true)
  const visible = useRef(true)
  const epoch = useRef(0)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  const frame = useRef<number | null>(null)
  const nativeFrame = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dragOffset = useRef(0)
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion)
  const [entrance, setEntrance] = useState(() => prefersReducedMotion() ? 0 : tabSwipeArrivalDirection(arrival, tabIndex, Date.now()))

  const clearFrame = () => {
    if (frame.current !== null && isH5) window.cancelAnimationFrame(frame.current)
    frame.current = null
    if (nativeFrame.current !== null) clearTimeout(nativeFrame.current)
    nativeFrame.current = null
  }
  const clearTimers = () => {
    clearFrame()
    timers.current.forEach(timer => clearTimeout(timer))
    timers.current.clear()
  }
  const later = (callback: () => void, delay: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer)
      if (alive.current && visible.current) callback()
    }, delay)
    timers.current.add(timer)
  }
  // 只更新隔离容器的两项短变量，不经过 React render，也不重传根背景/外观样式。
  const paint = (offset: number, transition: string) => {
    const node = motionNode.current
    if (!node || !node.style) return
    node.style.setProperty('--tab-drag-transition', transition)
    node.style.setProperty('--tab-drag-transform', 'translate3d(' + offset.toFixed(2) + 'px,0,0)')
  }
  const clearPaint = () => {
    const node = motionNode.current
    if (!node || !node.style) return
    // Taro 4.1.9 removeProperty 会把 CSS 变量名转驼峰；空值 setProperty 才能正确删除。
    node.style.setProperty('--tab-drag-transition', '')
    node.style.setProperty('--tab-drag-transform', '')
  }
  const reset = () => {
    clearTimers()
    epoch.current++
    gesture.current = null
    navigating.current = false
    dragOffset.current = 0
    clearPaint()
    if (alive.current) setEntrance(0)
  }
  const springBack = () => {
    const moved = Math.abs(dragOffset.current) > 0.1
    clearTimers()
    epoch.current++
    gesture.current = null
    navigating.current = false
    dragOffset.current = 0
    setEntrance(0)
    if (!moved || reducedMotion || swipeDisabled) { clearPaint(); return }
    paint(0, 'transform 160ms cubic-bezier(.2,.8,.2,1)')
    later(clearPaint, 170)
  }
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; clearTimers(); clearPaint(); epoch.current++; gesture.current = null }
  }, [])
  useEffect(() => {
    if (!isH5 || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(query.matches)
    if (query.addEventListener) query.addEventListener('change', update)
    else query.addListener(update)
    return () => {
      if (query.removeEventListener) query.removeEventListener('change', update)
      else query.removeListener(update)
    }
  }, [])
  useEffect(() => { if (swipeDisabled || reducedMotion) reset() }, [swipeDisabled, reducedMotion])
  useDidShow(() => {
    visible.current = true
    const direction = tabSwipeArrivalDirection(arrival, tabIndex, Date.now())
    // 任意页面显示后都消费掉旧意图，避免稍后点击同一 tab 被误认为滑动。
    arrival = null
    reset()
    if (tabIndex !== undefined) applyTabBarTheme(themeKey)
    if (!direction || prefersReducedMotion() || swipeDisabled) return
    setEntrance(direction)
    later(() => setEntrance(0), 150)
  })
  useDidHide(() => { visible.current = false; reset() })
  const wallpaper = bgMode === 'image' && !!bgUrl
  const fillAlpha = wallpaper ? wallpaperGlassAlpha(cardAlpha) : 0.52 + cardAlpha * 0.22
  const style = {
    '--primary': theme.primary,
    '--primary-rgb': theme.primaryRgb,
    '--page-bg': theme.pageBg,
    '--surface': wallpaper ? rgbaStr(theme.surface, 0.38) : theme.surface,
    '--surface-2': wallpaper ? rgbaStr(theme.surface2, 0.26) : theme.surface2,
    '--text-main': wallpaper ? (theme.dark ? '#F2F4F8' : '#172130') : theme.textMain,
    '--text-sub': wallpaper ? (theme.dark ? '#DEE4EF' : '#344154') : theme.textSub,
    '--card-text': wallpaper ? (theme.dark ? '#F2F4F8' : '#172130') : theme.cardText,
    '--weekend-bg': wallpaper ? rgbaStr(theme.weekendBg, 0.35) : theme.weekendBg,
    '--empty-border': theme.emptyBorder,
    '--divider': wallpaper ? rgbaStr(theme.textSub, 0.2) : theme.divider,
    '--glass-fill': rgbaStr(theme.surface, fillAlpha),
    '--glass-filter': wallpaper ? 'blur(24px) saturate(115%) brightness(' + (theme.dark ? '.62' : '1.65') + ')' : 'blur(18px) saturate(135%)',
    '--glass-text-shadow': wallpaper ? '0 1px 3px ' + rgbaStr(theme.surface, 0.8) : 'none',
    backgroundColor: theme.pageBg
  } as CSSProperties
  if (wallpaper) {
    style.backgroundImage = `linear-gradient(${rgbaStr(theme.pageBg, 0.28)}, ${rgbaStr(theme.pageBg, 0.28)}), url(${JSON.stringify(bgUrl)})`
    style.backgroundSize = 'cover'
    style.backgroundPosition = 'center'
    style.backgroundRepeat = 'no-repeat'
  } else if (bgMode === 'gradient') {
    style.backgroundImage = `radial-gradient(120% 62% at 88% -8%, rgba(${theme.primaryRgb},.30), rgba(${theme.primaryRgb},0) 58%), linear-gradient(168deg, rgba(${theme.primaryRgb},.16), rgba(${theme.primaryRgb},0) 52%)`
  }

  const onStart = (event: ITouchEvent) => {
    const action = tabSwipeStartAction(event.touches.length, swipeDisabled || tabIndex === undefined, navigating.current, !!gesture.current || Math.abs(dragOffset.current) > 0.1)
    if (action === 'ignore') return
    if (action === 'cancel') { springBack(); return }
    const target = event.target
    const targetId = target && target.dataset && target.dataset.sid ? String(target.dataset.sid) : target && target.id
    const node = targetId ? taroDocument.getElementById(targetId) : null
    const resolved = node || (target && target.tagName ? target : null)
    if (tabSwipeBlockedTarget(resolved as TabSwipeNode | null)) { if (gesture.current) springBack(); return }
    const touch = event.touches[0]
    let width = 375
    try { width = Taro.getSystemInfoSync().windowWidth || width } catch (e) {}
    if (touch.clientX < 24 || touch.clientX > width - 24) { if (gesture.current) springBack(); return }
    reset()
    gesture.current = { x: touch.clientX, y: touch.clientY, width, started: Date.now(), tracking: false }
  }
  const onMove = (event: ITouchEvent) => {
    const start = gesture.current
    if (!start || swipeDisabled) return
    if (event.touches.length !== 1) { springBack(); return }
    const touch = event.touches[0]
    const rawDx = touch.clientX - start.x
    const dx = Math.abs(rawDx)
    const dy = Math.abs(touch.clientY - start.y)
    if (tabSwipeShouldCancel(dx, dy, event.touches.length)) { springBack(); return }
    if (!start.tracking && (dx < 10 || dx < dy * 1.4)) return
    start.tracking = true
    if (reducedMotion || tabIndex === undefined) return
    dragOffset.current = tabSwipeOffset(tabIndex, rawDx, start.width)
    if (isH5) {
      if (frame.current !== null) return
      frame.current = window.requestAnimationFrame(() => {
        frame.current = null
        if (alive.current && visible.current) paint(dragOffset.current, 'none')
      })
    } else {
      // 小程序只桥接很短的 motion style，视图层 transform 补间；不重渲染整页。
      if (nativeFrame.current !== null) return
      nativeFrame.current = setTimeout(() => {
        nativeFrame.current = null
        if (alive.current && visible.current) paint(dragOffset.current, 'transform 28ms linear')
      }, 24)
    }
  }
  const onEnd = (event: ITouchEvent) => {
    const start = gesture.current
    gesture.current = null
    if (!start || swipeDisabled || tabIndex === undefined || navigating.current) return
    const touch = event.changedTouches[0]
    if (!touch) { springBack(); return }
    const target = tabSwipeTarget(tabIndex, touch.clientX - start.x, touch.clientY - start.y, Date.now() - start.started)
    if (target === null) { if (start.tracking) springBack(); return }
    clearTimers()
    const currentEpoch = ++epoch.current
    navigating.current = true
    const transition = { target, direction: target > tabIndex ? 1 : -1, at: Date.now() }
    arrival = transition
    const failed = () => {
      if (arrival === transition) arrival = null
      if (currentEpoch !== epoch.current || !visible.current || !alive.current) return
      springBack()
      Taro.showToast({ title: '页面切换失败，请重试', icon: 'none' })
    }
    later(failed, 2500)
    // 松手确认即导航，不在这里等待离场动画。
    try {
      Taro.switchTab({ url: TAB_ROUTES[target] }).then(() => {
        if (currentEpoch === epoch.current) reset()
      }).catch(failed)
    } catch (error) { failed() }
  }

  return (
    <View className={'page-root theme-' + themeKey + (theme.dark ? ' dark' : '') + (wallpaper ? ' has-wallpaper' : '') +
      (tabIndex !== undefined ? ' tab-page' : '') + (entrance ? ' tab-arrive-' + (entrance > 0 ? 'right' : 'left') : '') + ' ' + className}
      style={style} onTouchStart={onStart} onTouchMove={onMove} onTouchEnd={onEnd}
      onTouchCancel={() => { if (!navigating.current) springBack() }}>
      <View ref={motionNode} className={'tab-motion-scope' + (swipeDisabled ? ' motion-disabled' : '')}>
        {children}
      </View>
    </View>
  )
}
