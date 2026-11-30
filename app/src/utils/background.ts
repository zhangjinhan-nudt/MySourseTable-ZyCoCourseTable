import Taro from '@tarojs/taro'

const displayCache = new Map<string, { url: string; image?: HTMLImageElement; ready?: Promise<void> }>()
const pendingCleanup = new Set<string>()

/** H5 样式只传递短 URL，大图保留在独立持久化记录，避免滑杆每帧复制 data URL。 */
export function backgroundDisplayUrl(source: string | null): string | null {
  if (!source || process.env.TARO_ENV !== 'h5' || !source.startsWith('data:image/')) return source
  const cached = displayCache.get(source)
  if (cached) return cached.url
  try {
    const comma = source.indexOf(',')
    const mime = source.slice(5, source.indexOf(';'))
    const raw = atob(source.slice(comma + 1))
    const bytes = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }))
    displayCache.set(source, { url })
    return url
  } catch (_) { return source }
}

/** 发布背景前完成读取与解码；已加载图像会被后续页面复用。 */
export async function preloadBackground(source: string): Promise<void> {
  if (process.env.TARO_ENV !== 'h5') {
    const result = await Taro.getImageInfo({ src: source })
    if (!result.width || !result.height) throw new Error('图片读取失败，请换一张图片')
    return
  }
  const url = backgroundDisplayUrl(source) || source
  let entry = displayCache.get(source)
  if (entry && entry.ready) return entry.ready
  if (!entry) { entry = { url }; displayCache.set(source, entry) }
  const image = new Image()
  entry.image = image
  const ready = new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('图片准备超时，请换一张图片')), 15000)
    image.onload = () => {
      const decoded = typeof image.decode === 'function' ? image.decode() : Promise.resolve()
      decoded.then(() => { clearTimeout(timeout); resolve() }, () => { clearTimeout(timeout); reject(new Error('图片解码失败，请换一张图片')) })
    }
    image.onerror = () => { clearTimeout(timeout); reject(new Error('图片读取失败，请换一张图片')) }
    image.src = url
  })
  entry.ready = ready
  try { await ready } catch (error) { entry.ready = undefined; throw error }
}

/** 在新背景成功写入持久化记录后才清理旧文件，防止重开时引用已删文件。 */
export function queueBackgroundCleanup(source: string | null) {
  if (source) pendingCleanup.add(source)
}
export function cleanupUnusedBackgrounds(activeSource: string | null) {
  pendingCleanup.forEach(source => {
    if (source === activeSource) return
    pendingCleanup.delete(source)
    if (process.env.TARO_ENV !== 'h5' && !/^(https?:|data:|blob:)/.test(source)) Taro.removeSavedFile({ filePath: source }).catch(() => {})
  })
  // 保留当前与上一张的解码缓存；避免仍在完成上一帧的页面引用失效。
  if (process.env.TARO_ENV === 'h5' && displayCache.size > 2) {
    const sources = Array.from(displayCache.keys())
    sources.slice(0, -1).forEach(source => {
      if (source === activeSource || displayCache.size <= 2) return
      const entry = displayCache.get(source)
      if (entry && entry.url.startsWith('blob:')) URL.revokeObjectURL(entry.url)
      displayCache.delete(source)
    })
  }
}

/** 小程序保存到持久文件；H5 保存压缩后的 data URL，避免重开页面时 blob URL 失效。 */
export async function persistBackground(tempPath: string): Promise<string> {
  if (process.env.TARO_ENV !== 'h5') {
    await preloadBackground(tempPath)
    const result = await Taro.saveFile({ tempFilePath: tempPath })
    if (!('savedFilePath' in result) || !result.savedFilePath) throw new Error('图片未保存，请重试')
    try { await preloadBackground(result.savedFilePath); return result.savedFilePath }
    catch (error) { Taro.removeSavedFile({ filePath: result.savedFilePath }).catch(() => {}); throw error }
  }
  await preloadBackground(tempPath)
  const prepared = displayCache.get(tempPath)
  const image = prepared && prepared.image
  if (!image) throw new Error('图片读取失败，请换一张图片')
  const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('当前预览环境无法保存图片')
  context.fillStyle = '#F7F5F2'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const saved = canvas.toDataURL('image/jpeg', 0.82)
  await preloadBackground(saved)
  return saved
}
