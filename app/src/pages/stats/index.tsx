import { useState } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { useApp } from '../../store/AppContext'
import { rgbaStr } from '../../utils/color'
import { getLayoutMetrics } from '../../utils/layout'
import { courseSlotsForWeek, slotTimeLabel, summarizeCredits } from '../../utils/courseLayout'
import { datesOfWeek, fmtYmd, weekdayOrder } from '../../utils/date'
import PageShell from '../../components/PageShell'

import './index.scss'

const WK_SINGLE = ['一', '二', '三', '四', '五', '六', '日']
const CAT_ALPHAS = [1, 0.6, 0.3, 0.8, 0.45, 0.65]

export default function Stats() {
  const { theme, week, courses, semester } = useApp()
  const [metrics] = useState(getLayoutMetrics)
  const [selectedDay, setSelectedDay] = useState((new Date().getDay() + 6) % 7)

  const weekDates = datesOfWeek(semester, week)
  const dateForDay = (day: number) => weekDates[weekdayOrder(day, semester.weekStart)]
  const daySlots = courseSlotsForWeek(courses, semester, week)
  const dayCounts = [0, 0, 0, 0, 0, 0, 0]
  daySlots.forEach(item => {
    dayCounts[item.slot.day - 1] += item.slot.end - item.slot.start + 1
  })
  const total = dayCounts.reduce((s, v) => s + v, 0)
  const max = Math.max(...dayCounts) || 1
  const selectedSlots = daySlots.filter(item => item.slot.day === selectedDay + 1).sort((a, b) => a.slot.start - b.slot.start)

  // 学分进度（按已录入课程的学分汇总）
  const targetCredits = 43
  const creditSummary = summarizeCredits(courses)
  const totalCredits = creditSummary.credits
  const creditLabel = creditSummary.confirmed ? String(Math.round(totalCredits * 10) / 10) : '—'
  const pct = Math.min(100, Math.round((totalCredits / targetCredits) * 1000) / 10)
  const ringDeg = (pct * 3.6).toFixed(1)

  // 类别计数与类别学分（保持首次出现顺序）
  const catCounts: { name: string; count: number; credits: number; pending: number }[] = []
  courses.forEach(c => {
    const item = catCounts.find(x => x.name === c.category)
    const cr = c.creditPending ? 0 : Number(c.credit) || 0
    if (item) {
      item.count += 1
      item.credits += cr
      item.pending += c.creditPending ? 1 : 0
    } else {
      catCounts.push({ name: c.category, count: 1, credits: cr, pending: c.creditPending ? 1 : 0 })
    }
  })

  const fmtCredit = (n: number) => String(Math.round(n * 10) / 10)

  return (
    <PageShell tabIndex={2}>
      <View className='view-head' style={{ paddingTop: metrics.contentTop + 6 + 'px' }}>统计</View>
      <ScrollView scrollY className='stat-scroll'>
        {courses.length === 0 ? (
          <View className='card stat-empty-card'>
            <View className='card-title'>学分修读进度</View>
            <Text className='stat-empty-main'>暂无课程数据</Text>
            <Text className='stat-empty-sub'>去「课表」添加课程后，自动统计学分与课时</Text>
          </View>
        ) : (
          <>
        <View className='card'>
          <View className='card-title'>学分修读进度</View>
          <View className='ring-wrap'>
            <View className='ring'>
              <View className='ring-progress' style={{ background: `conic-gradient(${theme.primary} 0 ${ringDeg}deg, rgba(${theme.primaryRgb}, .12) ${ringDeg}deg 360deg)` }} />
              <View className='ring-txt'>
                <Text className='b'>
                  {creditLabel}/{targetCredits}
                </Text>
                <Text className='s'>{creditSummary.confirmed ? '已录入学分' : '学分待补充'}</Text>
              </View>
            </View>
            <View className='ring-side'>
              <View className='ring-line'>
                <Text>培养计划总学分</Text>
                <Text className='b'>{targetCredits}</Text>
              </View>
              <View className='ring-line'>
                <Text>已录入学分</Text>
                <Text className='b'>{creditLabel}</Text>
              </View>
              <View className='ring-line'>
                <Text>已录入占比</Text>
                <Text className='b'>{creditSummary.confirmed ? pct + '%' : '待补充'}</Text>
              </View>
            </View>
          </View>
          {creditSummary.pending ? <Text className='stat-empty-sub'>{creditSummary.pending} 门学分待补充，暂不计入学分汇总</Text> : null}
        </View>

        <View className='card'>
          <View className='card-title-row'>
            <Text className='card-title-txt'>每周课时分布</Text>
            <Text className='card-title-sub'>第 {week} 周 · 共 {total} 节</Text>
          </View>
          <View className='bars'>
            {dayCounts.map((val, i) => (
              <View key={i} ariaRole='button' ariaLabel={'周' + WK_SINGLE[i] + '，' + val + '节，点击查看课程'}
                className={'bar-col' + (fmtYmd(dateForDay(i + 1)) === fmtYmd(new Date()) ? ' today' : '') + (i === selectedDay ? ' selected' : '')}
                onClick={() => setSelectedDay(i)}>
                <View className='bar-area'>
                  <Text className='bar-val'>{val}</Text>
                  <View
                    className='bar'
                    style={{ height: val === 0 ? Taro.pxTransform(2) : ((val / max) * 100).toFixed(2) + '%' }}
                  />
                </View>
                <Text className='bar-wk'>{WK_SINGLE[i]}</Text>
              </View>
            ))}
          </View>
          <View key={week + '-' + selectedDay} className='stat-day-detail'>
            <Text className='stat-day-title'>周{WK_SINGLE[selectedDay]} · {dateForDay(selectedDay + 1).getMonth() + 1}/{dateForDay(selectedDay + 1).getDate()} · {dayCounts[selectedDay]} 节</Text>
            {selectedSlots.length ? selectedSlots.map((item, i) => (
              <View key={item.course.id + '-' + item.slot.start + '-' + i} className='stat-day-course'>
                <Text>{item.course.name}</Text><Text>{slotTimeLabel(item.slot, semester)}</Text>
              </View>
            )) : <Text className='stat-day-empty'>这一天没有课程安排</Text>}
          </View>
        </View>

        <View className='card'>
          <View className='card-title'>课程类别占比 · {courses.length} 门</View>
          {catCounts.map((c, i) => (
            <View key={c.name} className='cat-row'>
              <Text className='cat-name'>{c.name}</Text>
              <View className='cat-track'>
                <View
                  className='cat-fill'
                  style={{
                    width: ((c.count / courses.length) * 100).toFixed(2) + '%',
                    background: rgbaStr(theme.primary, i < CAT_ALPHAS.length ? CAT_ALPHAS[i] : 0.5)
                  }}
                />
              </View>
              <Text className='cat-num'>
                {c.count} 门{c.count > c.pending ? ' · ' + fmtCredit(c.credits) + ' 学分' : ''}{c.pending ? ' · ' + c.pending + ' 门待补' : ''}
              </Text>
            </View>
          ))}
        </View>
          </>
        )}
      </ScrollView>
    </PageShell>
  )
}
