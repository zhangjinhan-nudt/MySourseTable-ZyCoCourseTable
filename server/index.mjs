import http from 'node:http'
import { startRecommendation, readRecommendation, safeError } from './services.mjs'
import { loginWechat, sessionFor, logout } from './auth.mjs'
import { getWeather, searchCities } from './weather.mjs'

// 本地服务只监听回环地址。上线时置于带身份认证、限流和 HTTPS 的网关后。
const server = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  const origin = req.headers.origin || ''
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) res.setHeader('Access-Control-Allow-Origin', origin)
  if (origin && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) { res.writeHead(403); res.end(JSON.stringify({ error: '不允许的请求来源' })); return }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return }
  try {
    const url = new URL(req.url, 'http://localhost')
    let result
    if (url.pathname === '/api/health') result = { ok: true, analysisConfigured: !!process.env.DEEPSEEK_API_KEY, wechatConfigured: !!process.env.WECHAT_APP_ID && !!process.env.WECHAT_APP_SECRET }
    else if (req.method === 'GET' && url.pathname === '/api/weather') result = await getWeather(url.searchParams)
    else if (req.method === 'GET' && url.pathname === '/api/weather/cities') result = await searchCities(url.searchParams.get('q'))
    else if (req.method === 'GET' && url.pathname === '/api/auth/session') result = sessionFor(req.headers.authorization)
    else if (req.method === 'POST' && url.pathname === '/api/auth/logout') result = logout(req.headers.authorization)
    else if (req.method === 'GET' && url.pathname.startsWith('/api/recommendations/')) result = readRecommendation(url.pathname.split('/').pop())
    else if (req.method === 'POST' && ['/api/recommendations', '/api/auth/wechat'].includes(url.pathname)) {
      let body = ''
      for await (const chunk of req) { body += chunk; if (body.length > 48000) throw new Error('请求过大') }
      const input = JSON.parse(body)
      result = url.pathname === '/api/auth/wechat' ? await loginWechat(input.code) : startRecommendation(input)
    } else { res.writeHead(404); res.end(JSON.stringify({ error: '接口不存在' })); return }
    res.end(JSON.stringify(result))
  } catch (error) {
    res.writeHead(502)
    res.end(JSON.stringify({ error: safeError(error) }))
  }
})
server.listen(Number(process.env.PORT || 8787), '127.0.0.1', () => console.log('Course services ready on 127.0.0.1:' + (process.env.PORT || 8787)))
