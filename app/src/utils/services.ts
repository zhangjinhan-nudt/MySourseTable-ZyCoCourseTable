import Taro from '@tarojs/taro'
import type { PaperItem } from '../constants'

export interface Analysis { score: number; summary: string; suggestions: string[]; generatedAt: string; source: string }
export interface PaperFeed { items: PaperItem[]; source: string; fetchedAt: string }
export interface ResearchTopic { name: string; origin: 'course' | 'interest'; courseCount: number; keywords: string[] }
export interface RecommendationInput {
  date: string
  courses: { name: string; start: string; end: string }[]
  enrollments: { name: string; category: string; field: string; credit: number }[]
  interests: string[]
  force?: boolean
}
export interface Recommendations {
  analysis: Analysis
  topics: ResearchTopic[]
  frontierSummary: string
  papers: PaperFeed
  warnings: string[]
}
interface RecommendationJob {
  jobId: string
  state: 'running' | 'succeeded' | 'failed'
  stage: string
  result?: Recommendations
  error?: string
}

/** 短请求轮询本地任务，避免一次模型调用超过微信网络请求时限。 */
export function requestRecommendations(input: RecommendationInput, onProgress: (stage: string) => void) {
  let cancelled = false
  let abortCurrent: (() => void) | null = null
  let releaseDelay: (() => void) | null = null
  const startedAt = Date.now()
  const request = async (path: string, data?: RecommendationInput): Promise<RecommendationJob> => {
    if (cancelled) throw new Error('请求已取消')
    if (!SERVICE_BASE_URL) throw new Error('智能服务尚未连接，请启动本地服务')
    const task = Taro.request<RecommendationJob>({ url: SERVICE_BASE_URL + path, method: data ? 'POST' : 'GET', data, timeout: 20000 })
    abortCurrent = () => task.abort()
    try {
      const res = await task
      if (cancelled) throw new Error('请求已取消')
      if (res.statusCode !== 200 && res.statusCode !== 202) throw new Error((res.data && res.data.error) || '智能服务连接失败，请重试')
      return res.data
    } catch (error) {
      if (error instanceof Error) throw error
      throw new Error('无法连接本地智能服务，请确认服务已启动')
    } finally { abortCurrent = null }
  }
  const promise = (async () => {
    let job = await request('/api/recommendations', input)
    while (!cancelled) {
      if (job.state === 'failed') throw new Error(job.error || '推荐生成失败，请重试')
      if (job.state === 'succeeded') {
        if (!job.result || !job.result.analysis || !job.result.papers || !Array.isArray(job.result.topics)) throw new Error('推荐结果不完整，请重试')
        return job.result
      }
      if (!job.jobId) throw new Error('推荐任务未启动，请重试')
      if (Date.now() - startedAt > 200000) throw new Error('推荐耗时较长，请稍后刷新')
      onProgress(job.stage || '正在生成个性化推荐')
      await new Promise<void>(resolve => {
        const timer = setTimeout(() => { releaseDelay = null; resolve() }, 1500)
        releaseDelay = () => { clearTimeout(timer); resolve() }
      })
      if (!cancelled) job = await request('/api/recommendations/' + encodeURIComponent(job.jobId))
    }
    throw new Error('请求已取消')
  })()
  return {
    promise,
    cancel: () => { cancelled = true; if (abortCurrent) abortCurrent(); if (releaseDelay) releaseDelay() }
  }
}
