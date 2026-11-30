import { useEffect, useState } from 'react'
import { View, Text, ScrollView, Input } from '@tarojs/components'
import Taro, { useDidHide, useDidShow } from '@tarojs/taro'
import { clockMinutes, courseSlotsOnDate, slotClock, slotTimeLabel } from '../../utils/courseLayout'
import { currentWeekOf, dayDiff, fmtYmd, parseYmd } from '../../utils/date'
import { requestRecommendations } from '../../utils/services'
import type { Recommendations } from '../../utils/services'
import AddCourseSheet from '../../components/AddCourseSheet'
import DetailSheet from '../../components/DetailSheet'
import Sheet from '../../components/Sheet'
import { useApp } from '../../store/AppContext'
import { WEEKDAYS } from '../../constants'
import type { Course, PaperItem } from '../../constants'
import { rgbaStr } from '../../utils/color'
import { getLayoutMetrics } from '../../utils/layout'
import WeatherCard from '../../components/WeatherCard'
import CustomScheduleCard from '../../components/CustomScheduleCard'
import PageShell from '../../components/PageShell'
import SeasonEffect from '../../components/SeasonEffect'
import { currentWeatherEffect } from '../../utils/weatherEffect'
import type { WeatherInfo } from '../../utils/weather'
import PaperSheet from '../../components/PaperSheet'
import { Toast, useToast } from '../../components/Toast'
import './index.scss'

const INTEREST_KEY = 'research-interests:v1'
const CACHE_KEY = 'recommendations:v3'
const stored = (key: string) => { try { return Taro.getStorageSync(key) } catch (_) { return null } }
const cleanInterests = (items: unknown): string[] => !Array.isArray(items) ? [] : items
  .filter(v => typeof v === 'string').map(v => v.trim().slice(0, 40)).filter((v, i, all) => v && all.indexOf(v) === i).slice(0, 6)
const localTime = (value: string) => {
  const d = new Date(value)
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2)
}
const splitAdvice = (value: string) => {
  const colon = value.search(/[：:]/)
  return colon > 0 && colon <= 12 ? { title: value.slice(0, colon), body: value.slice(colon + 1).trim() } : { title: '', body: value }
}

export default function Schedule() {
  const { theme, weekOffset, courses, semester, fxOn, deleteCourse } = useApp()
  const toast = useToast()
  const [metrics] = useState(getLayoutMetrics)
  const [clock, setClock] = useState(() => new Date())
  const [visible, setVisible] = useState(true)
  const [weather, setWeather] = useState<WeatherInfo | null>(null)
  useDidShow(() => { setClock(new Date()); setVisible(true) })
  useDidHide(() => setVisible(false))
  useEffect(() => {
    if (!visible) return
    const timer = setInterval(() => setClock(new Date()), 30000)
    return () => clearInterval(timer)
  }, [visible])
  const [detailCourse, setDetailCourse] = useState<Course | null>(null)
  const [editCourse, setEditCourse] = useState<Course | null>(null)
  const [interests, setInterests] = useState<string[]>(() => cleanInterests(stored(INTEREST_KEY)))
  const [editingInterests, setEditingInterests] = useState(false)
  const [draftInterests, setDraftInterests] = useState<string[]>([])
  const [result, setResult] = useState<{ key: string; value: Recommendations } | null>(null)
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState('')
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [showBasis, setShowBasis] = useState(false)
  const [expandedPapers, setExpandedPapers] = useState<string[]>([])
  const [showAllPapers, setShowAllPapers] = useState(false)
  const [paper, setPaper] = useState<PaperItem | null>(null)
  const [weatherSheetOpen, setWeatherSheetOpen] = useState(false)
  const [customScheduleSheetOpen, setCustomScheduleSheetOpen] = useState(false)
  const overlayOpen = editingInterests || !!detailCourse || !!editCourse || !!paper || weatherSheetOpen || customScheduleSheetOpen

  const openLink = (url: string) => {
    if (process.env.TARO_ENV === 'h5') window.open(url, '_blank', 'noopener,noreferrer')
    else Taro.setClipboardData({ data: url, success: () => toast.show('链接已复制，可在浏览器打开查看原文') })
  }
  const date = fmtYmd(clock)
  const week = currentWeekOf(semester, weekOffset)
  const dow = (clock.getDay() + 6) % 7
  const weekX = WEEKDAYS[dow]
  const semesterDay = dayDiff(clock, parseYmd(semester.startDate))
  const inSemester = semesterDay >= 0 && semesterDay < semester.totalWeeks * 7
  const isHoliday = semester.holidays.includes(date)
  const todayCourses = courses.reduce<Course[]>((items, c) => items.concat(courseSlotsOnDate(c, date, semester, week).map(item => item.course)), [])
    .sort((a, b) => {
      const aTime = clockMinutes(slotClock(a, semester).start)
      const bTime = clockMinutes(slotClock(b, semester).start)
      return aTime !== null && bTime !== null ? aTime - bTime : a.start - b.start
    })
  const todayTotal = todayCourses.reduce((s, c) => s + c.end - c.start + 1, 0)
  const nowMin = clock.getHours() * 60 + clock.getMinutes()
  const hasUnknownTimes = todayCourses.some(c => !slotClock(c, semester).known)
  const payloadKey = JSON.stringify({
    date,
    courses: todayCourses.map(c => {
      const time = slotClock(c, semester)
      return { name: c.name, start: time.start, end: time.end }
    }),
    enrollments: courses.map(c => ({ name: c.name, category: c.category, field: c.sub, credit: c.credit })),
    interests
  })
  const recommendation = result && result.key === payloadKey ? result.value : null
  const analysis = recommendation ? recommendation.analysis : null
  const paperItems = recommendation ? recommendation.papers.items : []
  const visiblePapers = showAllPapers ? paperItems : paperItems.slice(0, 3)
  const suggestions = analysis ? analysis.suggestions : []
  const topics = recommendation ? recommendation.topics : []
  useEffect(() => { setShowAllPapers(false) }, [payloadKey])

  useEffect(() => {
    if (hasUnknownTimes) {
      setBusy(false); setStage(''); setError('今日有课程尚未填写完整上课时间，请补充节次时间后再生成分析。')
      return
    }
    let alive = true
    setBusy(true); setError(''); setStage('正在读取今日课程与研究兴趣')
    const saved = stored(CACHE_KEY)
    if (saved && saved.key === payloadKey && saved.value && saved.value.analysis && saved.value.papers && Array.isArray(saved.value.topics)) setResult(saved)
    const task = requestRecommendations({ ...JSON.parse(payloadKey), force: retry > 0 }, progress => { if (alive) setStage(progress) })
    task.promise.then(value => {
      if (!alive) return
      const next = { key: payloadKey, value }
      setResult(next)
      try { Taro.setStorageSync(CACHE_KEY, next) } catch (_) { /* 当前结果仍可阅读 */ }
    }).catch(failure => { if (alive) setError(failure.message || '推荐加载失败，请重试') })
      .finally(() => { if (alive) { setBusy(false); setStage('') } })
    return () => { alive = false; task.cancel() }
  }, [payloadKey, retry, hasUnknownTimes])

  const refresh = () => { if (!busy) setRetry(v => v + 1) }
  const editInterests = () => { setDraftInterests(interests.length ? interests.slice() : ['']); setEditingInterests(true) }
  const saveInterests = () => {
    const value = cleanInterests(draftInterests)
    try { Taro.setStorageSync(INTEREST_KEY, value) } catch (_) { toast.show('本机存储不可用，本次选择仍会生效') }
    setInterests(value); setEditingInterests(false); setExpandedPapers([])
    toast.show(value.length ? '研究兴趣已保存，将结合选课更新推荐' : '已切换为根据选课自动推荐')
  }
  const toggleAbstract = (url: string) => setExpandedPapers(values => values.includes(url) ? values.filter(v => v !== url) : values.concat(url))
  const statusOf = (c: Course) => {
    const time = slotClock(c, semester)
    const start = clockMinutes(time.start)
    const end = clockMinutes(time.end)
    if (!time.known || start === null || end === null) return { key: 'unknown', label: '时间待补充' }
    if (nowMin >= end) return { key: 'done', label: '已结束' }
    if (nowMin >= start) return { key: 'now', label: '进行中' }
    return { key: 'todo', label: '未开始' }
  }
  const currentCourse = todayCourses.find(c => statusOf(c).key === 'now')
  const nextCourse = todayCourses.find(c => statusOf(c).key === 'todo')
  const focusCourse = currentCourse || nextCourse
  const focusClock = focusCourse ? slotClock(focusCourse, semester) : null
  const focusBoundary = focusClock ? clockMinutes(currentCourse ? focusClock.end : focusClock.start) : null
  const focusMinutes = focusBoundary === null ? 0 : focusBoundary - nowMin
  const focusTimeLeft = focusMinutes >= 60 ? Math.floor(focusMinutes / 60) + '小时' + (focusMinutes % 60 ? focusMinutes % 60 + '分钟' : '') : focusMinutes + '分钟'
  const courseFields = courses.reduce<{ name: string; count: number }[]>((list, c) => {
    const name = c.sub || c.category || '未分类'
    const existing = list.find(item => item.name === name)
    if (existing) existing.count += 1
    else list.push({ name, count: 1 })
    return list
  }, [])
  const exploreTerms = topics.reduce<string[]>((all, topic) => all.concat(topic.keywords), []).slice(0, 5)
  const exploreUrl = 'https://arxiv.org/search/?query=' + encodeURIComponent(exploreTerms.join(' OR ') || interests.join(' OR ') || courses.map(c => c.name).slice(0, 3).join(' OR ')) + '&searchtype=all&order=-announced_date_first&size=50'

  return (
    <PageShell tabIndex={0} className='schedule-page' swipeDisabled={overlayOpen}>
      <SeasonEffect effect={currentWeatherEffect(weather, clock)} active={fxOn && visible && !overlayOpen} />
      <View className='view-head' style={{ paddingTop: metrics.contentTop + 'px' }}>
        <View className='sched-row1' style={{ height: metrics.navRowH + 'px' }}>
          <Text className='sched-date'>{clock.getMonth() + 1}月{clock.getDate()}日 {weekX}</Text>
        </View>
        <View className='sched-row2'>
          <Text className='sched-sub'>{inSemester ? '第 ' + week + ' 周' : '学期外'} · 今日 {todayTotal} 节课</Text>
          <Text className='sched-sub'>课程 · 日程 · 科研</Text>
        </View>
      </View>
      <ScrollView scrollY className='sched-scroll'>
        <View className='sched-inner'>
          <View className='card today-courses-card'>
            <View className='service-heading'><View className='card-title'>今日课程</View><Text className='course-count'>{todayCourses.length} 段 · {todayTotal} 节</Text></View>
            {focusCourse ? <View className={'course-focus' + (currentCourse ? ' is-current' : '')} onClick={() => setDetailCourse(focusCourse)}>
              <View className='course-focus-top'><Text className='course-focus-label'>{currentCourse ? '正在上课' : '下一堂课'}</Text><Text className='course-focus-countdown'>{focusTimeLeft}{currentCourse ? '后下课' : '后开始'}</Text></View>
              <Text className='course-focus-name'>{focusCourse.name}</Text>
              <View className='course-focus-meta'><Text>{slotTimeLabel(focusCourse, semester)}</Text><Text>{focusCourse.room || '地点待定'}</Text></View>
            </View> : todayCourses.length ? <View className='course-day-complete'>{hasUnknownTimes ? '部分课程时间待补充，完整安排如下' : '今日课程已结束，完整安排如下'}</View> : null}
            {todayCourses.length === 0 ? <View className='tl-empty'><Text>{!inSemester ? '当前日期不在本学期内' : isHoliday ? '今日为假日 · 自由安排' : '今日无课 · 自由科研日'}</Text></View> : todayCourses.map((c, i) => {
              const st = statusOf(c)
              const time = slotClock(c, semester)
              return <View key={c.id + '-' + c.start + '-' + i} className='tl-item'>
                <View className='tl-time'><Text>{time.start || '第' + c.start + '节'}</Text><Text>{time.end || '时间待补充'}</Text></View>
                <View className='tl-line'><View className='tl-dot' style={{ background: theme.palette[c.colorIdx % theme.palette.length] }} /><View className='tl-bar' /></View>
                <View className={'tl-card' + (st.key === 'now' ? ' is-current' : '')} onClick={() => setDetailCourse(c)}>
                  <View className='tl-top'><Text className='tl-name'>{c.name}</Text><View className={'tl-tag ' + st.key}>{st.label}</View></View>
                  <Text className='tl-info'>{c.teacher + ' · ' + c.room + ' · 第' + c.start + '-' + c.end + '节'}</Text>
                </View>
              </View>
            })}
          </View>

          <CustomScheduleCard date={date} onSheetChange={setCustomScheduleSheetOpen} />
          <WeatherCard onSheetChange={setWeatherSheetOpen} onWeatherChange={setWeather} />

          <View className='research-section-heading'><Text>科研参考</Text><Text>结合选课与研究兴趣</Text></View>

          <View className='card insight-card'>
            <View className='service-heading'><View className='card-title'>今日强度分析</View><View className={'service-action' + (busy ? ' disabled' : '')} onClick={refresh}>{busy ? '生成中' : '重新分析'}</View></View>
            <View className='insight-tags'><Text className='insight-tag'>{todayCourses.length} 段课程</Text><Text className='insight-tag'>{courses.length} 门选课</Text><Text className='insight-tag'>{interests.length ? interests.length + ' 个研究兴趣' : '按选课推荐'}</Text></View>
            <View className='score-row'>
              <View className='score-ball' style={{ background: rgbaStr(theme.primary, 0.12) }}><Text className='score-num'>{analysis ? analysis.score : Math.min(10, todayTotal)}</Text><Text className='score-sub'>/10</Text></View>
              <Text className='ana-text'>{analysis ? analysis.summary : '今日 ' + todayTotal + ' 节课，' + (busy ? '正在生成个性化分析。' : '智能分析暂未生成。')}</Text>
            </View>
            {busy ? <View className='generation-status'><View className='generation-pulse' /><Text>{stage}{recommendation ? ' · 保留上次结果' : ''}</Text></View> : null}
            <Text className='paper-note'>{analysis ? 'DeepSeek · ' + localTime(analysis.generatedAt) + ' 生成' : '当前分数为本地课时估算，尚未生成 AI 分析'}</Text>
            {error ? <View className='recommendation-error'><Text>{error}{recommendation ? ' · 当前显示同一选课与兴趣的上次结果' : ''}</Text><View className='service-action' onClick={refresh}>重试</View></View> : null}
            <View className={'basis-toggle' + (showBasis ? ' expanded' : '')} onClick={() => setShowBasis(v => !v)}><Text>查看推荐依据</Text><Text className='disclosure-chevron'>⌄</Text></View>
            {showBasis ? <View className='basis-panel'>
              <Text className='basis-label'>选课分布 · {courses.length} 门</Text>
              <View className='interest-tags'>{courseFields.length ? courseFields.map(field => <Text key={field.name} className='interest-tag'>{field.name} · {field.count}</Text>) : <Text className='empty-copy'>暂未选课，可先添加研究兴趣。</Text>}</View>
              {topics.length ? <><Text className='basis-label'>模型识别的研究方向</Text><View className='topic-list'>{topics.map((topic, i) => <View className='topic-row' key={topic.name + i}><Text>{topic.name}</Text><Text className='topic-origin'>{topic.origin === 'interest' ? '来自研究兴趣' : '关联 ' + topic.courseCount + ' 门课程'}</Text></View>)}</View></> : null}
              <Text className='basis-copy'>分析结合今日课程时段、全部选课的领域分布、研究兴趣与检索到的近期论文。</Text>
            </View> : null}
          </View>

          <View className='card research-card'>
            <View className='service-heading'><View className='card-title'>科研建议</View><Text className='section-caption'>DeepSeek · 个性化建议</Text></View>
            {suggestions.length ? <>
              {suggestions.map(suggestion => {
                const advice = splitAdvice(suggestion)
                return <View key={suggestion} className='research-advice'><View className='advice-dot' /><Text className='advice-copy'>{advice.title ? <Text className='advice-title'>{advice.title}：</Text> : null}{advice.body}</Text></View>
              })}
            </> : <View className='empty-state'><Text className='empty-title'>{busy ? '正在结合课程与前沿论文生成建议' : '个性化建议尚未生成'}</Text>{!busy ? <Text className='empty-copy'>可在今日强度分析中重试。</Text> : null}</View>}
          </View>

          <View className='card papers-card'>
            <View className='service-heading'><View className='card-title'>论文推荐</View><View className='service-action' onClick={editInterests}>编辑兴趣</View></View>
            <View className='interest-tags'>
              {interests.length ? interests.map(item => <View className='interest-tag custom-interest' key={item}>{item}</View>) : <View className='interest-tag custom-interest'>根据选课自动推荐</View>}
            </View>
            <Text className='interest-hint'>结合全部选课，可随时加入你关注的方向。</Text>
            {recommendation && recommendation.frontierSummary ? <View className='frontier-card'><Text className='frontier-label'>前沿速览 · DeepSeek</Text><Text className='frontier-copy'>{recommendation.frontierSummary}</Text></View> : null}
            {visiblePapers.map((p, i) => <View className='paper-item paper-interactive' key={p.url}>
              <View className='paper-index-row'><Text className='paper-index'>{p.id ? '[' + p.id + ']' : ('0' + (i + 1)).slice(-2)}</Text><Text className='paper-date'>{p.date}</Text></View>
              <View onClick={() => setPaper(p)}><Text className='paper-title'>{p.title}</Text><Text className='paper-meta'>{p.venue + ' · ' + p.tag}</Text></View>
              {p.reason ? <View className='paper-reason'><Text className='paper-reason-label'>与你相关</Text><Text>{p.reason}</Text></View> : null}
              <View className='paper-controls'><View className='paper-control' onClick={() => toggleAbstract(p.url)}>{expandedPapers.includes(p.url) ? '收起摘要 ↑' : '展开摘要 ↓'}</View><View className='paper-control primary-link' onClick={() => setPaper(p)}>详情与原文 ↗</View></View>
              {expandedPapers.includes(p.url) ? <View className='paper-abstract'><Text className='paper-authors'>{p.authors}</Text><Text>{p.abstract}</Text></View> : null}
            </View>)}
            {paperItems.length > 3 ? <View className='paper-list-toggle' onClick={() => setShowAllPapers(value => !value)}>{showAllPapers ? '收起更多论文 ↑' : '展开其余 ' + (paperItems.length - 3) + ' 篇 ↓'}</View> : null}
            {!paperItems.length ? <View className='empty-state'><Text className='empty-title'>{busy ? '正在匹配与你相关的论文' : '暂无推荐论文'}</Text><Text className='empty-copy'>{busy ? '检索真实文献后，模型会说明每篇论文与你的关联。' : interests.length || courses.length ? '可尝试编辑研究兴趣，或刷新重新检索。' : '添加课程或研究兴趣，开始获取个性化论文推荐。'}</Text></View> : null}
            {recommendation && recommendation.warnings ? recommendation.warnings.map((warning, i) => <Text className='service-error' key={i}>{warning}</Text>) : null}
            <View className='paper-footer'><View className={'paper-control' + (busy ? ' disabled' : '')} onClick={refresh}>{busy ? '正在更新推荐…' : '刷新推荐'}</View>{courses.length || interests.length ? <View className='paper-control' onClick={() => openLink(exploreUrl)}>浏览更多论文 ↗</View> : null}</View>
            <Text className='paper-note'>{recommendation ? recommendation.papers.source + ' · 检索于 ' + localTime(recommendation.papers.fetchedAt) : '论文来自 arXiv，推荐与解读由 DeepSeek 生成'}</Text>
          </View>
        </View>
      </ScrollView>

      <Sheet show={editingInterests} title='编辑研究兴趣' onClose={() => setEditingInterests(false)} footer={<><View className='btn ghost' onClick={() => setEditingInterests(false)}>取消</View><View className='btn primary' onClick={saveInterests}>保存并更新推荐</View></>}>
        <Text className='interest-editor-copy'>输入你想关注的方向，例如「智能体」「具身智能」。推荐始终结合选课；留空则由模型从选课中识别方向。</Text>
        <Text className='interest-editor-count'>{draftInterests.length}/6 个方向 · 每项最多 40 字</Text>
        {draftInterests.map((value, i) => <View className='interest-input-row' key={i}><Text className='interest-input-index'>{i + 1}</Text><Input className='interest-input' value={value} maxlength={40} placeholder='输入研究方向，如智能体' onInput={event => setDraftInterests(items => items.map((item, n) => n === i ? event.detail.value : item))} /><View className='interest-remove' onClick={() => setDraftInterests(items => items.filter((_, n) => n !== i))}>移除</View></View>)}
        {draftInterests.length < 6 ? <View className='add-interest-row' onClick={() => setDraftInterests(items => items.concat(''))}>＋ 添加一个方向</View> : null}
        <View className='reset-interests' onClick={() => setDraftInterests([])}>清空兴趣，仅根据选课推荐</View>
      </Sheet>
      <DetailSheet show={!!detailCourse} course={detailCourse} onClose={() => setDetailCourse(null)} onEdit={() => { setEditCourse(detailCourse ? courses.find(c => c.id === detailCourse.id) || detailCourse : null); setDetailCourse(null) }} onDelete={() => { if (detailCourse) Taro.showModal({ title: '删除课程', content: '删除后可以从回收站恢复。', success: res => { if (res.confirm) { deleteCourse(detailCourse.id); setDetailCourse(null) } } }) }} />
      <AddCourseSheet show={!!editCourse} course={editCourse} onClose={() => setEditCourse(null)} onSaved={() => { setEditCourse(null); toast.show('课程已更新') }} />
      <PaperSheet show={!!paper} paper={paper} onClose={() => setPaper(null)} onCopy={openLink} />
      <Toast text={toast.text} />
    </PageShell>
  )
}
