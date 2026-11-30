export const TAB_ROUTES = ['/pages/schedule/index', '/pages/index/index', '/pages/stats/index', '/pages/mine/index']

export interface TabSwipeArrival { target: number; direction: number; at: number }

/** 只消费真实滑动留下的一次性意图；普通 tab 点击不推断动画方向。 */
export function tabSwipeArrivalDirection(intent: TabSwipeArrival | null, index: number | undefined, now: number): number {
  if (!intent || intent.target !== index || !Number.isInteger(index) || index === undefined || index < 0 || index >= TAB_ROUTES.length) return 0
  if (!Number.isFinite(now) || !Number.isFinite(intent.at) || now < intent.at || now - intent.at > 1000) return 0
  return intent.direction === 1 || intent.direction === -1 ? intent.direction : 0
}

/** 按用户约定：手指右划到右侧标签，左划到左侧标签；不循环越界。 */
export function tabSwipeTarget(index: number, dx: number, dy: number, elapsed: number): number | null {
  if (![index, dx, dy, elapsed].every(Number.isFinite) || !Number.isInteger(index)) return null
  if (index < 0 || index >= TAB_ROUTES.length) return null
  if (elapsed < 50 || elapsed > 750 || Math.abs(dx) < 72 || Math.abs(dx) < Math.abs(dy) * 1.8) return null
  const target = index + (dx > 0 ? 1 : -1)
  return target >= 0 && target < TAB_ROUTES.length ? target : null
}

export interface TabSwipeNode {
  tagName?: string
  nodeName?: string
  dataset?: Record<string, unknown>
  props?: Record<string, unknown>
  parentNode?: TabSwipeNode | null
  getAttribute?: (name: string) => unknown
  hasAttribute?: (name: string) => boolean
}

const enabled = (value: unknown) => value !== undefined && value !== null && value !== false && value !== 'false'

/** 原生事件可能没有 tagName；调用方先用 sid/id 查到 Taro 节点，再向上检查交互容器。 */
export function tabSwipeBlockedTarget(target: TabSwipeNode | null): boolean {
  if (!target) return true
  let node: TabSwipeNode | null = target
  for (let depth = 0; node && depth < 40; depth++) {
    const tag = (node.tagName || node.nodeName || '').toLowerCase()
    if (/input|textarea|slider|switch|picker|swiper|video|canvas/.test(tag)) return true
    if (node.dataset && enabled(node.dataset.noTabSwipe)) return true
    if (/scroll-view/.test(tag)) {
      const props = node.props || {}
      const scrollX = props.scrollX !== undefined ? props.scrollX : props['scroll-x']
      // Taro getAttribute 对不存在属性返回空串；须先检查属性确实存在。
      if (enabled(scrollX) || (node.hasAttribute && node.hasAttribute('scroll-x') && node.getAttribute && enabled(node.getAttribute('scroll-x')))) return true
    }
    node = node.parentNode || null
  }
  return false
}

export function tabSwipeShouldCancel(dx: number, dy: number, touches: number): boolean {
  return touches !== 1 || (Math.abs(dy) > 16 && Math.abs(dy) > Math.abs(dx) * 0.8)
}

export function tabSwipeStartAction(touches: number, unavailable: boolean, navigating: boolean, hasGesture: boolean): 'ignore' | 'cancel' | 'start' {
  if (navigating) return 'ignore'
  if (unavailable || touches !== 1) return hasGesture ? 'cancel' : 'ignore'
  return 'start'
}

/** 小幅跟手，不把页面拖空；边界加大阻尼，松手后回弹。单位为设备 px。 */
export function tabSwipeOffset(index: number, dx: number, viewportWidth: number): number {
  if (!Number.isInteger(index) || index < 0 || index >= TAB_ROUTES.length || !Number.isFinite(dx)) return 0
  const width = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 375
  const limit = Math.min(72, width * 0.18)
  const atBoundary = (index === 0 && dx < 0) || (index === TAB_ROUTES.length - 1 && dx > 0)
  const distance = limit * (1 - Math.exp(-Math.abs(dx) / (limit * 1.5)))
  return (dx < 0 ? -1 : 1) * distance * (atBoundary ? 0.3 : 1)
}
