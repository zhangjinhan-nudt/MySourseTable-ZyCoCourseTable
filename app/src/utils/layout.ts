import Taro from '@tarojs/taro'

export interface LayoutMetrics {
  /** 内容区起始 y（逻辑 px）：微信端与胶囊顶对齐，其余端避开状态栏 */
  contentTop: number
  /** 首行内容高度（逻辑 px）：微信端与胶囊同高 */
  navRowH: number
}

export function getLayoutMetrics(): LayoutMetrics {
  try {
    const sys = Taro.getSystemInfoSync()
    const sbh = sys.statusBarHeight || 0
    if (process.env.TARO_ENV === 'weapp') {
      const rect = Taro.getMenuButtonBoundingClientRect()
      if (rect && rect.top > 0 && rect.height > 0) {
        return { contentTop: rect.top, navRowH: rect.height }
      }
    }
    return { contentTop: sbh + 16, navRowH: 32 }
  } catch (e) {
    return { contentTop: 16, navRowH: 32 }
  }
}
