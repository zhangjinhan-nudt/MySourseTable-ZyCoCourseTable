import { useCallback, useRef, useState } from 'react'
import { View } from '@tarojs/components'

export function Toast({ text }: { text: string }) {
  const last = useRef('')
  if (text) last.current = text
  // 淡出阶段保留上一条文案，避免出现空白深色胶囊
  return <View className={text ? 'toast show' : 'toast'}>{text || last.current}</View>
}

export function useToast() {
  const [text, setText] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const show = useCallback((msg: string) => {
    if (timer.current) clearTimeout(timer.current)
    setText(msg)
    timer.current = setTimeout(() => setText(''), 1800)
  }, [])

  return { text, show }
}
