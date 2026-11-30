import { createHash, randomBytes } from 'node:crypto'
const sessions = new Map()
export async function loginWechat(code, fetcher = fetch, env = process.env) {
  if (typeof code !== 'string' || !/^[\w-]{6,256}$/.test(code)) throw new Error('微信登录凭证无效，请重新登录')
  if (!env.WECHAT_APP_ID || !env.WECHAT_APP_SECRET) throw new Error('微信登录尚未配置，请在本地服务填写 WECHAT_APP_ID 和 WECHAT_APP_SECRET')
  const appid = env.WECHAT_APP_ID
  const query = new URLSearchParams({ appid, secret: env.WECHAT_APP_SECRET, js_code: code, grant_type: 'authorization_code' })
  let result
  try {
    const response = await fetcher('https://api.weixin.qq.com/sns/jscode2session?' + query, { signal: AbortSignal.timeout(15000) })
    if (!response.ok) throw new Error('upstream')
    result = await response.json()
  } catch { throw new Error('微信登录服务暂时不可用，请重试') }
  if (result.errcode || typeof result.openid !== 'string' || !result.openid) throw new Error(result.errcode === 40163 ? '微信登录凭证已使用，请重新登录' : '微信登录验证失败，请检查小程序配置后重试')
  for (const [token, session] of sessions) if (session.expiresAt < Date.now()) sessions.delete(token)
  if (sessions.size >= 500) sessions.delete(sessions.keys().next().value)
  const token = randomBytes(32).toString('hex')
  const session = { user: { id: createHash('sha256').update(appid + ':' + result.openid).digest('hex').slice(0, 24) }, expiresAt: Date.now() + 12 * 3600000 }
  sessions.set(token, session)
  // session_key 和 openid 不下发给客户端。
  return { token, ...session }
}
export function sessionFor(authorization) {
  const token = typeof authorization === 'string' && authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  const session = sessions.get(token)
  if (!session || session.expiresAt <= Date.now()) { sessions.delete(token); throw new Error('登录已过期，请重新登录') }
  return session
}
export function logout(authorization) {
  if (typeof authorization === 'string' && authorization.startsWith('Bearer ')) sessions.delete(authorization.slice(7))
  return { ok: true }
}
