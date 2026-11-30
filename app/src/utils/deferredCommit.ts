/** 合并连续输入；退出页面时同步写入最后一个快照，失败时保留待写数据。 */
export function createDeferredCommit<T>(write: (value: T) => void, delay = 300) {
  let timer: ReturnType<typeof setTimeout> | null = null
  let pending: { value: T } | null = null
  const flush = (): boolean => {
    if (timer !== null) { clearTimeout(timer); timer = null }
    if (!pending) return true
    const snapshot = pending
    try {
      write(snapshot.value)
      if (pending === snapshot) pending = null
      return true
    } catch (_) { return false }
  }
  return {
    queue(value: T) {
      pending = { value }
      if (timer !== null) clearTimeout(timer)
      timer = setTimeout(flush, delay)
    },
    flush
  }
}
