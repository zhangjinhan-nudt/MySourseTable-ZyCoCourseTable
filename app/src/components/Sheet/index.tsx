import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { View, Text, Image, ScrollView } from '@tarojs/components'

import { useApp } from '../../store/AppContext'

import closeLight from '../../assets/icons/close_light.png'
import closeDark from '../../assets/icons/close_dark.png'

interface SheetProps {
  show: boolean
  title: string
  onClose: () => void
  footer?: ReactNode
  children: ReactNode
}

export default function Sheet({ show, title, onClose, footer, children }: SheetProps) {
  const { theme } = useApp()
  // H5 端 tabBar 由 DOM 渲染在页面底部，需把弹窗抬到 tabBar 之上；
  // 非 tab 页没有 tabBar 时保持贴底，避免底部留出空隙
  const isH5 = process.env.TARO_ENV === 'h5'
  const [h5Bottom, setH5Bottom] = useState(0)

  useEffect(() => {
    if (!isH5 || !show) return
    const bar = document.querySelector('.taro-tabbar__tabbar-bottom') as HTMLElement | null
    const rect = bar ? bar.getBoundingClientRect() : null
    setH5Bottom(rect && rect.height > 0 ? rect.height : 0)
  }, [isH5, show])

  return (
    <>
      <View className={show ? 'mask show' : 'mask'} onClick={onClose} onTouchStart={e => e.stopPropagation()} />
      <View
        className={show ? 'sheet show' : 'sheet'}
        style={isH5 && h5Bottom > 0 ? { bottom: h5Bottom + 'px' } : undefined}
        onTouchStart={e => e.stopPropagation()}
      >
        <View className='sheet-bar' />
        <View className='sheet-head'>
          <Text className='sheet-title'>{title}</Text>
          <View className='icon-btn' onClick={onClose}>
            <Image className='icon-img-19' src={theme.dark ? closeDark : closeLight} />
          </View>
        </View>
        <ScrollView scrollY className='sheet-body'>
          {children}
        </ScrollView>
        {footer ? <View className='sheet-foot'>{footer}</View> : null}
      </View>
    </>
  )
}
