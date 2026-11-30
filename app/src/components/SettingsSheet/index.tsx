import { useEffect, useRef, useState } from 'react'
import { View, Text, Slider } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { useApp } from '../../store/AppContext'
import { THEMES, THEME_KEYS } from '../../constants'
import Sheet from '../Sheet'
import { persistBackground } from '../../utils/background'
import { flushState } from '../../utils/storage'
import { rgbaStr } from '../../utils/color'

interface SettingsSheetProps {
  show: boolean
  onClose: () => void
  hideMore?: boolean
}

const ROW_OPTS = [
  { h: 52, label: '紧凑 · 52px' },
  { h: 64, label: '标准 · 64px' },
  { h: 80, label: '宽松 · 80px' }
]

export default function SettingsSheet({ show, onClose, hideMore }: SettingsSheetProps) {
  const {
    theme,
    themeKey,
    setThemeKey,
    bgMode,
    setBgMode,
    setBackground,
    cardAlpha,
    setCardAlpha,
    rowH,
    setRowH,
    fxOn,
    setFxOn
  } = useApp()
  const [savingBackground, setSavingBackground] = useState(false)
  const selectingBackground = useRef(false)
  const alphaTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const queuedAlpha = useRef<number | null>(null)

  const flushAlpha = () => {
    if (alphaTimer.current !== null) { clearTimeout(alphaTimer.current); alphaTimer.current = null }
    if (queuedAlpha.current !== null) { setCardAlpha(queuedAlpha.current); queuedAlpha.current = null }
  }
  const previewAlpha = (value: number) => {
    queuedAlpha.current = value
    if (alphaTimer.current === null) alphaTimer.current = setTimeout(flushAlpha, 16)
  }
  useEffect(() => { if (!show) flushAlpha() }, [show])
  useEffect(() => {
    const flush = () => { flushAlpha(); flushState() }
    const visibility = () => { if (document.visibilityState === 'hidden') flush() }
    if (process.env.TARO_ENV === 'h5') {
      window.addEventListener('pagehide', flush)
      document.addEventListener('visibilitychange', visibility)
    } else Taro.onAppHide(flush)
    return () => {
      flush()
      if (process.env.TARO_ENV === 'h5') {
        window.removeEventListener('pagehide', flush)
        document.removeEventListener('visibilitychange', visibility)
      } else Taro.offAppHide(flush)
    }
  }, [])
  const close = () => { flushAlpha(); onClose() }
  const chooseImage = async () => {
    if (selectingBackground.current) return
    selectingBackground.current = true
    setSavingBackground(true)
    let selected = false
    try {
      const res = await Taro.chooseImage({ count: 1, sizeType: ['compressed'] })
      const path = res.tempFilePaths[0]
      if (!path) return
      selected = true
      const saved = await persistBackground(path)
      // 图片已解码可用后一次发布，避免空背景、旧浓度等中间帧。
      flushAlpha()
      setBackground({ mode: 'image', url: saved, cardAlpha: 0.75 })
      Taro.showToast({ title: '已应用到全部页面', icon: 'none' })
    } catch (error) {
      if (selected) Taro.showToast({ title: '图片保存失败，请重试', icon: 'none' })
    } finally {
      selectingBackground.current = false
      setSavingBackground(false)
    }
  }

  return (
    <Sheet show={show} title='个性化设置' onClose={close}>
      <View className='set-sec'>配色方案</View>
      <View className='theme-grid'>
        {THEME_KEYS.map(key => {
          const t = THEMES[key]
          const selected = key === themeKey
          return (
            <View
              key={key}
              className={'theme-card' + (selected ? ' on' : '')}
              style={selected ? { borderColor: t.primary, backgroundColor: rgbaStr(t.primary, 0.13) } : undefined}
              onClick={() => setThemeKey(key)}
            >
              <View className='theme-choice-top'>
                <View className='theme-dots'>
                  <View className='theme-dot' style={{ background: t.primary }} />
                  <View className='theme-dot' style={{ background: t.pageBg }} />
                  <View className='theme-dot' style={{ background: t.palette[0] }} />
                </View>
                <View className={'theme-check' + (selected ? ' selected' : '')} style={selected ? { backgroundColor: t.primary, borderColor: t.primary, color: t.dark ? t.pageBg : '#fff' } : undefined}>{selected ? '✓' : ''}</View>
              </View>
              <View className='theme-choice-label'><Text className='theme-name'>{t.name + (t.dark ? ' · 深色' : '')}</Text><Text className='theme-current'>{selected ? '当前' : ''}</Text></View>
            </View>
          )
        })}
      </View>

      <View className='set-sec'>全局页面背景</View>
      <View className='chips'>
        <View className={'chip' + (bgMode === 'default' ? ' on' : '')} onClick={() => !savingBackground && setBgMode('default')}>
          主题默认
        </View>
        <View className={'chip' + (bgMode === 'gradient' ? ' on' : '')} onClick={() => !savingBackground && setBgMode('gradient')}>
          内置渐变
        </View>
        <View className={'chip' + (bgMode === 'image' ? ' on' : '')} onClick={chooseImage}>
          {savingBackground ? '准备图片中…' : '上传图片'}
        </View>
      </View>
      {bgMode === 'image' ? (
        <View
          className='btn ghost mini'
          onClick={() => {
            if (!savingBackground) setBackground({ mode: 'default', url: null })
          }}
        >
          移除背景
        </View>
      ) : null}

      <View className='set-sec'>
        <Text>玻璃卡片浓度</Text>
        <Text className='alpha-val'>{Math.round(cardAlpha * 100)}%</Text>
      </View>
      <Slider
        min={30}
        max={100}
        value={Math.round(cardAlpha * 100)}
        activeColor={theme.primary}
        backgroundColor={theme.surface2}
        blockSize={16}
        onChange={e => { queuedAlpha.current = e.detail.value / 100; flushAlpha() }}
        onChanging={e => previewAlpha(e.detail.value / 100)}
      />

      <View className='set-sec'>网格尺寸</View>
      <View className='chips'>
        {ROW_OPTS.map(o => (
          <View key={o.h} className={'chip' + (rowH === o.h ? ' on' : '')} onClick={() => setRowH(o.h)}>
            {o.label}
          </View>
        ))}
      </View>

      <View className='set-sec'>天气动效</View>
      <View className='chips'>
        <View className={'chip' + (fxOn ? ' on' : '')} onClick={() => setFxOn(true)}>
          随当地天气变化
        </View>
        <View className={'chip' + (!fxOn ? ' on' : '')} onClick={() => setFxOn(false)}>
          关闭
        </View>
      </View>

      {hideMore ? null : (
        <View
          className='btn ghost mini'
          style={{ width: '100%', marginTop: '16px' }}
          onClick={() => {
            close()
            Taro.navigateTo({ url: '/pages/settings/index' })
          }}
        >
          更多课表设置（名称 / 开学时间 / 节数 / 课程管理）
        </View>
      )}
    </Sheet>
  )
}
