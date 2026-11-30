import Taro from '@tarojs/taro'

export interface LocalProfile { nickname: string; avatar: string; signature: string }
export interface WechatSession { token: string; expiresAt: string | number; user: { id: string } }
const PROFILE_KEY = 'local-profile:v1'
const SESSION_KEY = 'wechat-session:v1'
export function loadProfile(): LocalProfile {
  try {
    const saved = Taro.getStorageSync(PROFILE_KEY) || {}
    return { nickname: typeof saved.nickname === 'string' ? saved.nickname : '', avatar: typeof saved.avatar === 'string' ? saved.avatar : '', signature: typeof saved.signature === 'string' ? saved.signature : '' }
  } catch (_) { return { nickname: '', avatar: '', signature: '' } }
}
export function saveProfile(profile: LocalProfile) {
  Taro.setStorageSync(PROFILE_KEY, { nickname: profile.nickname.trim().slice(0, 30), avatar: profile.avatar, signature: profile.signature.trim().slice(0, 60) })
}
async function authRequest<T>(path: string, data?: { code: string }, token?: string, logout = false): Promise<T> {
  if (!SERVICE_BASE_URL) throw new Error('登录服务尚未连接')
  try {
    const response = await Taro.request<T & { error?: string }>({ url: SERVICE_BASE_URL + path, method: data || logout ? 'POST' : 'GET', data, header: token ? { Authorization: 'Bearer ' + token } : {}, timeout: 20000 })
    if (response.statusCode !== 200) throw new Error((response.data && response.data.error) || '微信登录暂时不可用，请重试')
    return response.data
  } catch (error) {
    if (error instanceof Error) throw error
    throw new Error('登录服务连接失败，请稍后重试')
  }
}
export function storedSession(): WechatSession | null {
  try {
    const value = Taro.getStorageSync(SESSION_KEY)
    if (!value || !value.token || !value.user || new Date(value.expiresAt).getTime() <= Date.now()) return null
    return value
  } catch (_) { return null }
}
export async function verifySession(session: WechatSession): Promise<WechatSession> {
  const result = await authRequest<{ expiresAt: string | number; user: { id: string } }>('/api/auth/session', undefined, session.token)
  const value = { ...result, token: session.token }
  Taro.setStorageSync(SESSION_KEY, value)
  return value
}
export async function loginWeChat(): Promise<WechatSession> {
  if (process.env.TARO_ENV !== 'weapp') throw new Error('请在微信小程序中使用微信登录，当前可先编辑个人资料。')
  const health = await authRequest<{ wechatConfigured: boolean }>('/api/health')
  if (!health.wechatConfigured) throw new Error('微信登录服务尚未配置，当前可以继续使用游客模式并编辑资料。')
  const login = await Taro.login()
  if (!login.code) throw new Error('未能取得微信登录凭证，请重试')
  const session = await authRequest<WechatSession>('/api/auth/wechat', { code: login.code })
  if (!session.token || !session.user || !session.user.id) throw new Error('登录结果不完整，请重试')
  Taro.setStorageSync(SESSION_KEY, session)
  return session
}
export async function logoutWeChat(session: WechatSession | null) {
  try { if (session) await authRequest('/api/auth/logout', undefined, session.token, true) }
  finally { Taro.removeStorageSync(SESSION_KEY) }
}
export async function persistAvatar(path: string): Promise<string> {
  if (!path) return ''
  if (process.env.TARO_ENV !== 'h5') {
    const file = await Taro.saveFile({ tempFilePath: path })
    if (!('savedFilePath' in file) || !file.savedFilePath) throw new Error('头像保存失败，请重新选择')
    return file.savedFilePath
  }
  // 浏览器选择器产生的临时文件在保存时转为本地数据，刷新后头像仍可用。
  const response = await fetch(path)
  const blob = await response.blob()
  if (!/^image\/(jpeg|png|webp|gif)$/.test(blob.type) || blob.size > 2 * 1024 * 1024) throw new Error('请选择小于 2 MB 的常见格式图片')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('头像保存失败，请重新选择'))
    reader.readAsDataURL(blob)
  })
}
