import { useEffect, useMemo, useState } from 'react'
import type { ReactElement } from 'react'
import { View, Text, Image, ScrollView, Canvas } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { useApp } from '../../store/AppContext'
import { WEEKDAYS } from '../../constants'
import type { Course } from '../../constants'
import { rgbaStr } from '../../utils/color'
import { wallpaperGlassAlpha } from '../../utils/material'
import { getLayoutMetrics } from '../../utils/layout'
import { datesOfWeek, fmtYmd, weekdayOrder } from '../../utils/date'
import { courseSlotsForWeek, layoutSlots, slotClock, slotTimeLabel } from '../../utils/courseLayout'
import type { LaidSlot, SlotItem } from '../../utils/courseLayout'
import AddCourseSheet from '../../components/AddCourseSheet'
import DetailSheet from '../../components/DetailSheet'
import SettingsSheet from '../../components/SettingsSheet'
import Sheet from '../../components/Sheet'
import PageShell from '../../components/PageShell'
import { Toast, useToast } from '../../components/Toast'

import gearLight from '../../assets/icons/gear_light.png'
import gearDark from '../../assets/icons/gear_dark.png'
import arrowLeftLight from '../../assets/icons/arrow_left_light.png'
import arrowLeftDark from '../../assets/icons/arrow_left_dark.png'
import arrowRightLight from '../../assets/icons/arrow_right_light.png'
import arrowRightDark from '../../assets/icons/arrow_right_dark.png'
import plusWhite from '../../assets/icons/plus_white.png'

import './index.scss'

/** 半透明染色玻璃：连续透光渐变，避免硬高光与厚重内阴影。 */
const jelly = (hex: string, a: number, dark: boolean, wallpaper: boolean) => {
  const opacity = wallpaper ? wallpaperGlassAlpha(a) : Math.max(0.24, Math.min(0.88, a * (dark ? 0.88 : 0.82)))
  return `linear-gradient(145deg, ${rgbaStr(hex, opacity * 0.72)}, ${rgbaStr(hex, opacity)})`
}

const roundRect = (ctx: any, x: number, y: number, w: number, h: number, r: number) => {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.lineTo(x + w - rr, y)
  ctx.arcTo(x + w, y, x + w, y + rr, rr)
  ctx.lineTo(x + w, y + h - rr)
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr)
  ctx.lineTo(x + rr, y + h)
  ctx.arcTo(x, y + h, x, y + h - rr, rr)
  ctx.lineTo(x, y + rr)
  ctx.arcTo(x, y, x + rr, y, rr)
  ctx.closePath()
}

const fitText = (ctx: any, text: string, maxWidth: number) => {
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) {
    t = t.slice(0, t.length - 1)
  }
  return t + '…'
}

export default function Index() {
  const {
    theme,
    week,
    todayWeek,
    changeWeek,
    cardAlpha,
    bgMode,
    bgUrl,
    rowH,
    courses,
    semester,
    cornerRadius,
    showSat,
    showSun,
    showNonCurrentWeek,
    simpleMode,
    deleteCourse
  } = useApp()
  const toast = useToast()

  const [metrics] = useState(getLayoutMetrics)
  const [showAdd, setShowAdd] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showDetail, setShowDetail] = useState(false)
  const [detailCourse, setDetailCourse] = useState<Course | null>(null)
  const [editingCourse, setEditingCourse] = useState<Course | null>(null)
  const [overlapCourses, setOverlapCourses] = useState<Course[]>([])
  const [showOverlap, setShowOverlap] = useState(false)
  const [showWeeks, setShowWeeks] = useState(false)
  const [showDay, setShowDay] = useState(false)
  const [weekDirection, setWeekDirection] = useState('next')
  const [capsuleInset] = useState(() => {
    if (process.env.TARO_ENV !== 'weapp') return 0
    try {
      const rect = Taro.getMenuButtonBoundingClientRect()
      const info = Taro.getSystemInfoSync()
      return rect && rect.left > 0 ? Math.max(96, info.windowWidth - rect.left + 12) : 108
    } catch (e) {
      return 108
    }
  })

  const now = new Date()
  const todayDay = now.getDay() === 0 ? 7 : now.getDay()

  // 可见列：周一~周五 + 周六/周日开关；每周起始日为周日时排到最前
  const days = useMemo(() => {
    const list = [1, 2, 3, 4, 5]
    if (showSat) list.push(6)
    if (showSun || semester.weekStart === 0) list.push(7)
    list.sort((a, b) => weekdayOrder(a, semester.weekStart) - weekdayOrder(b, semester.weekStart))
    return list
  }, [showSat, showSun, semester.weekStart])

  const cols = days.length
  const colW = 100 / cols

  const weekDates = datesOfWeek(semester, week)
  const dateOfDay = (day: number) => weekDates[weekdayOrder(day, semester.weekStart)]

  const [selectedDay, setSelectedDay] = useState<number>(todayDay)
  useEffect(() => {
    if (days.indexOf(selectedDay) < 0) setSelectedDay(days[0])
  }, [days, selectedDay])

  const selectedDate = dateOfDay(selectedDay)
  const isHoliday = (day: number) => semester.holidays.indexOf(fmtYmd(dateOfDay(day))) >= 0
  const isToday = (day: number) => fmtYmd(dateOfDay(day)) === fmtYmd(now)
  const switchWeek = (delta: number) => {
    if (!delta || week + delta < 1 || week + delta > semester.totalWeeks) return
    setWeekDirection(delta > 0 ? 'next' : 'previous')
    changeWeek(delta)
  }

  const slotItems: SlotItem[] = courseSlotsForWeek(courses, semester, week, showNonCurrentWeek)
    .filter(item => days.indexOf(item.slot.day) >= 0)
    .map(item => {
      const start = Math.max(1, Math.min(item.slot.start, semester.periodsPerDay))
      const end = Math.max(start, Math.min(item.slot.end, semester.periodsPerDay))
      return { ...item, slot: { ...item.slot, start, end } }
    })

  // 同列重叠课程分栏排布
  const laid: LaidSlot[] = []
  days.forEach(day => {
    const items = slotItems.filter(it => it.slot.day === day)
    layoutSlots(items).forEach(x => laid.push(x))
  })
  const exportLaid: LaidSlot[] = []
  days.forEach(day => layoutSlots(slotItems.filter(item => item.slot.day === day && !item.off)).forEach(item => exportLaid.push(item)))

  const covered = (r: number, day: number) =>
    laid.some(x => x.slot.day === day && r >= x.slot.start && r <= x.slot.end)

  // 聚类：同一时段超过 3 门时收敛为「+N」聚合卡，避免压成细条
  const clusterGroups: { key: string; items: LaidSlot[] }[] = []
  laid.forEach(it => {
    const key = it.slot.day + '-' + it.cluster
    const g = clusterGroups.find(x => x.key === key)
    if (g) g.items.push(it)
    else clusterGroups.push({ key, items: [it] })
  })
  const isCrowded = (it: LaidSlot) => {
    const g = clusterGroups.find(x => x.key === it.slot.day + '-' + it.cluster)
    return !!g && g.items[0].lanes >= 4
  }
  const crowdedGroups = clusterGroups.filter(g => g.items[0].lanes >= 4)
  const selectedSlots = laid.filter(item => item.slot.day === selectedDay && !item.off)
    .sort((a, b) => a.slot.start - b.slot.start)
  const selectedCount = isHoliday(selectedDay) ? 0 : selectedSlots.length

  const pal = theme.palette
  const gridH = semester.periodsPerDay * rowH + (semester.periodsPerDay - 1) * 6

  // 空白格
  const cells: ReactElement[] = []
  for (let r = 1; r <= semester.periodsPerDay; r++) {
    days.forEach((day, ci) => {
      if (covered(r, day)) return
      cells.push(
        <View
          key={'e-' + r + '-' + day}
          className={
            'cell-empty' +
            (day >= 6 ? ' weekend' : '') +
            (isToday(day) ? ' today-cell' : '') +
            (isHoliday(day) ? ' holiday-cell' : '')
          }
          style={{
            left: 'calc(' + (ci * colW).toFixed(4) + '% + 1px)',
            width: 'calc(' + colW.toFixed(4) + '% - 3px)',
            top: Taro.pxTransform((r - 1) * (rowH + 6)),
            height: Taro.pxTransform(rowH),
            borderRadius: cornerRadius + 'px'
          }}
        />
      )
    })
  }

  const buildShareText = () => {
    const lines = [semester.name + ' 第' + week + '周']
    days.forEach(day => {
      const d = dateOfDay(day)
      lines.push('')
      lines.push(WEEKDAYS[day - 1] + ' ' + (d.getMonth() + 1) + '/' + d.getDate())
      laid
        .filter(x => x.slot.day === day && !x.off)
        .sort((a, b) => a.slot.start - b.slot.start)
        .forEach(x => {
          lines.push(
            '  ' +
              slotTimeLabel(x.slot, semester) +
              ' ' +
              x.course.name +
              (x.course.teacher ? ' · ' + x.course.teacher : '') +
              (x.course.room ? ' @' + x.course.room : '')
          )
        })
    })
    return lines.join('\n')
  }

  const exportImage = () => {
    if (process.env.TARO_ENV !== 'weapp') {
      Taro.setClipboardData({
        data: buildShareText(),
        success: () => toast.show('已复制课表文本，可粘贴分享')
      })
      return
    }
    const query = Taro.createSelectorQuery()
    query
      .select('#exportCanvas')
      .fields({ node: true, size: true })
      .exec((res: any) => {
        const node = res && res[0] ? res[0].node : null
        if (!node) {
          toast.show('导出失败：画布未就绪')
          return
        }
        try {
          const ctx = node.getContext('2d')
          const scale = 2
          const pad = 20 * scale
          const headerH = 92 * scale
          const gridY = headerH
          const rowHx = 52 * scale
          const gap = 6 * scale
          const railW = 30 * scale
          const W = 375 * scale
          const gridW = W - pad * 2 - railW
          const cellW = gridW / cols
          const H = gridY + semester.periodsPerDay * (rowHx + gap) + 34 * scale
          node.width = W
          node.height = H

          ctx.fillStyle = theme.pageBg
          ctx.fillRect(0, 0, W, H)

          // 标题
          ctx.fillStyle = theme.textMain
          ctx.font = 'bold ' + 19 * scale + 'px sans-serif'
          ctx.fillText(semester.name, pad, 38 * scale, W - pad * 2)
          ctx.fillStyle = theme.textSub
          ctx.font = 11 * scale + 'px sans-serif'
          ctx.fillText(
            '第 ' + week + ' 周 · ' + (selectedDate.getMonth() + 1) + '月' + selectedDate.getDate() + '日',
            pad,
            60 * scale
          )

          // 日期行
          days.forEach((day, ci) => {
            const cx = pad + railW + ci * cellW
            const d = dateOfDay(day)
            ctx.fillStyle = isToday(day) ? theme.primary : theme.textSub
            ctx.font = 10 * scale + 'px sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText(WEEKDAYS[day - 1].replace('周', ''), cx + cellW / 2, 78 * scale)
            ctx.fillStyle = isToday(day) ? theme.primary : theme.textMain
            ctx.font = 'bold ' + 12 * scale + 'px sans-serif'
            ctx.fillText(String(d.getDate()), cx + cellW / 2, 90 * scale)
          })
          ctx.textAlign = 'left'

          // 空白格
          for (let r = 1; r <= semester.periodsPerDay; r++) {
            days.forEach((day, ci) => {
              if (exportLaid.some(item => item.slot.day === day && r >= item.slot.start && r <= item.slot.end)) return
              ctx.fillStyle = theme.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)'
              roundRect(
                ctx,
                pad + railW + ci * cellW + scale,
                gridY + (r - 1) * (rowHx + gap) + scale,
                cellW - 2 * scale,
                rowHx - 2 * scale,
                8 * scale
              )
              ctx.fill()
            })
          }

          // 节次栏
          for (let r = 1; r <= semester.periodsPerDay; r++) {
            const p = semester.periodTimes[r - 1]
            const y = gridY + (r - 1) * (rowHx + gap)
            ctx.fillStyle = theme.textSub
            ctx.font = 'bold ' + 10 * scale + 'px sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText(String(r), pad + railW / 2, y + 18 * scale)
            if (p) {
              ctx.font = 7 * scale + 'px sans-serif'
              ctx.fillText(p.start, pad + railW / 2, y + 30 * scale)
            }
            ctx.textAlign = 'left'
          }

          // 课程卡片
          exportLaid.forEach(item => {
            const ci = days.indexOf(item.slot.day)
            if (ci < 0) return
            const c = item.course
            const laneW = cellW / item.lanes
            const x = pad + railW + ci * cellW + item.lane * laneW + scale
            const y = gridY + (item.slot.start - 1) * (rowHx + gap) + scale
            const w = laneW - 2 * scale
            const h = (item.slot.end - item.slot.start + 1) * rowHx + (item.slot.end - item.slot.start) * gap - 2 * scale
            ctx.globalAlpha = item.off ? 0.45 : 1
            ctx.fillStyle = pal[c.colorIdx % pal.length]
            roundRect(ctx, x, y, w, h, 8 * scale)
            ctx.fill()

            ctx.fillStyle = theme.cardText
            const fontSize = item.lanes >= 3 ? 9 : 10.5
            ctx.font = 'bold ' + fontSize * scale + 'px sans-serif'
            const name = fitText(ctx, c.name, w - 8 * scale)
            ctx.fillText(name, x + 4 * scale, y + 14 * scale)
            if (item.lanes < 3 && h > 34 * scale) {
              ctx.font = 8 * scale + 'px sans-serif'
              ctx.globalAlpha = item.off ? 0.35 : 0.85
              const room = fitText(ctx, c.room || '', w - 8 * scale)
              ctx.fillText(room, x + 4 * scale, y + 26 * scale)
              if (h > 48 * scale) {
                ctx.fillText(fitText(ctx, slotTimeLabel(item.slot, semester), w - 8 * scale), x + 4 * scale, y + 38 * scale)
              }
            }
            ctx.globalAlpha = 1
          })

          // 底部水印
          ctx.fillStyle = theme.textSub
          ctx.globalAlpha = 0.7
          ctx.font = 10 * scale + 'px sans-serif'
          ctx.textAlign = 'right'
          ctx.fillText('MyCourseTable · 智能课程表', W - pad, H - 12 * scale)
          ctx.globalAlpha = 1
          ctx.textAlign = 'left'

          Taro.canvasToTempFilePath({
            canvas: node,
            x: 0,
            y: 0,
            width: W,
            height: H,
            destWidth: W,
            destHeight: H,
            fileType: 'png',
            success: r => {
              Taro.saveImageToPhotosAlbum({
                filePath: r.tempFilePath,
                success: () => toast.show('课表图片已保存到相册'),
                fail: () => {
                  Taro.showModal({
                    title: '需要相册权限',
                    content: '请在系统设置中允许保存图片到相册，或长按课表截图保存。',
                    showCancel: false
                  })
                }
              })
            },
            fail: () => toast.show('导出失败，请稍后重试')
          } as any)
        } catch (e) {
          toast.show('导出失败，请稍后重试')
        }
      })
  }

  const openEdit = () => {
    if (!detailCourse) return
    setEditingCourse(courses.find(course => course.id === detailCourse.id) || detailCourse)
    setShowDetail(false)
    setShowAdd(true)
  }

  const handleDelete = () => {
    if (!detailCourse) return
    const target = detailCourse
    Taro.showModal({
      title: '删除课程',
      content: '确定删除「' + target.name + '」吗？删除后可在「课程管理-已删除」中恢复。',
      confirmText: '删除',
      confirmColor: '#D6524A'
    }).then(res => {
      if (res.confirm) {
        deleteCourse(target.id)
        setShowDetail(false)
        toast.show('已移到已删除课程')
      }
    })
  }

  return (
    <PageShell tabIndex={1} swipeDisabled={showAdd || showSettings || showDetail || showOverlap || showWeeks || showDay}>
      <View className='tb-topbar' style={{ paddingTop: metrics.contentTop + 'px' }}>
        <View className='tb-row1' style={{ minHeight: metrics.navRowH + 'px', paddingRight: capsuleInset + 'px' }}>
          <Text className='semester'>{semester.name}</Text>
        </View>
        <View className='tb-row2'>
          <View className='week-switch'>
            <View ariaRole='button' ariaLabel='上一周' className={'arrow' + (week <= 1 ? ' disabled' : '')} onClick={() => switchWeek(-1)}>
              <Image className='icon-img-16' src={theme.dark ? arrowLeftDark : arrowLeftLight} />
            </View>
            <View ariaRole='button' ariaLabel={'第' + week + '周，点击选择教学周'} className='week-label' onClick={() => setShowWeeks(true)}>
              <Text>第 {week} 周</Text>
              <Image className='week-chevron' src={theme.dark ? arrowRightDark : arrowRightLight} />
            </View>
            <View ariaRole='button' ariaLabel='下一周' className={'arrow' + (week >= semester.totalWeeks ? ' disabled' : '')} onClick={() => switchWeek(1)}>
              <Image className='icon-img-16' src={theme.dark ? arrowRightDark : arrowRightLight} />
            </View>
          </View>
          <View className='tb-actions'>
            <View className='txt-btn' onClick={exportImage}>
              导出
            </View>
            <View ariaRole='button' ariaLabel='课表设置' className='icon-btn' onClick={() => setShowSettings(true)}>
              <Image className='icon-img-19' src={theme.dark ? gearDark : gearLight} />
            </View>
            <View
              className='btn-add'
              onClick={() => {
                setEditingCourse(null)
                setShowAdd(true)
              }}
            >
              <Image className='icon-img-14' src={plusWhite} />
              <Text>添加课程</Text>
            </View>
          </View>
        </View>
        <View ariaRole='button' ariaLabel='查看所选日期的课程安排' className='selected-day-card' onClick={() => setShowDay(true)}>
          <View className='selected-day-copy'>
            <Text className='selected-day-date'>
              {selectedDate.getFullYear()}年{selectedDate.getMonth() + 1}月{selectedDate.getDate()}日
              <Text className='selected-day-weekday'>{WEEKDAYS[selectedDay - 1]}</Text>
            </Text>
            <Text className='selected-day-meta'>
              {isHoliday(selectedDay) ? '节假日 · 课程暂停' : selectedCount > 0 ? selectedCount + ' 次课程安排' : '当天暂无课程'} · 查看安排
            </Text>
          </View>
          <Image className='icon-img-16' src={theme.dark ? arrowRightDark : arrowRightLight} />
        </View>
      </View>

      <View className='date-row'>
        <View className='rail-spacer' />
        <View className='date-days'>
          {days.map((day, i) => (
            <View
              key={day}
              className={
                'date-cell' +
                (isToday(day) ? ' today' : '') +
                (day === selectedDay ? ' selected' : '') +
                (isHoliday(day) ? ' holiday' : '')
              }
              style={{ left: (i * colW).toFixed(4) + '%', width: colW.toFixed(4) + '%' }}
              onClick={() => setSelectedDay(day)}
            >
              <Text className='wk'>{WEEKDAYS[day - 1]}</Text>
              <Text className='dn'>{dateOfDay(day).getDate()}</Text>
            </View>
          ))}
        </View>
      </View>

      <ScrollView scrollY className='grid-scroll'>
        <View key={semester.id + '-' + week} className={'grid-area week-enter-' + weekDirection}>
          <View className='period-rail' style={{ height: Taro.pxTransform(gridH) }}>
            {Array.from({ length: semester.periodsPerDay }, (_, i) => {
              const p = semester.periodTimes[i]
              return (
                <View
                  key={i}
                  className='rail-row'
                  style={{
                    top: Taro.pxTransform(i * (rowH + 6)),
                    height: Taro.pxTransform(rowH)
                  }}
                >
                  <Text className='rail-num'>{i + 1}</Text>
                  <Text className='rail-time'>{p ? p.start : ''}</Text>
                </View>
              )
            })}
          </View>
          <View
            className={'course-grid rowh-' + rowH}
            style={{ height: Taro.pxTransform(gridH) }}
          >
            {cells}
            {laid.filter(it => !isCrowded(it)).map(item => {
              const c = item.course
              const ci = days.indexOf(item.slot.day)
              const laneW = colW / item.lanes
              const left = ci * colW + item.lane * laneW
              const top = (item.slot.start - 1) * (rowH + 6)
              const height =
                (item.slot.end - item.slot.start + 1) * rowH +
                (item.slot.end - item.slot.start) * 6
              const dense = item.lanes >= 3
              return (
                <View
                  key={c.id + '-' + item.slot.day + '-' + item.slot.start + '-' + item.lane}
                  className={
                    'course-card' +
                    (item.slot.day >= 6 ? ' weekend' : '') +
                    (item.off ? ' off-week' : '') +
                    (dense ? ' dense' : '') +
                    (simpleMode ? ' simple' : '')
                  }
                  style={{
                    left: 'calc(' + left.toFixed(4) + '% + 1.5px)',
                    width: 'calc(' + laneW.toFixed(4) + '% - 3px)',
                    top: Taro.pxTransform(top),
                    height: Taro.pxTransform(height),
                    borderRadius: cornerRadius + 'px',
                    background: jelly(pal[c.colorIdx % pal.length], cardAlpha, theme.dark, bgMode === 'image' && !!bgUrl)
                  }}
                  onClick={() => {
                    setDetailCourse(c)
                    setShowDetail(true)
                  }}
                >
                  <Text className='cc-name'>{c.name}</Text>
                  {simpleMode ? (
                    <Text className='cc-room'>{c.room}</Text>
                  ) : (
                    <>
                      {!dense ? <Text className='cc-teacher'>{c.teacher}</Text> : null}
                      <Text className='cc-room'>{c.room}</Text>
                      {!dense ? (
                        <Text className='cc-slot'>
                          {slotClock(item.slot, semester).known ? slotTimeLabel(item.slot, semester) : item.slot.start + '-' + item.slot.end + '节'}
                        </Text>
                      ) : null}
                    </>
                  )}
                </View>
              )
            })}
            {crowdedGroups.map(g => {
              const first = g.items[0]
              const ci = days.indexOf(first.slot.day)
              const unique = g.items.map(item => item.course)
              const minStart = g.items.reduce((m, x) => (x.slot.start < m ? x.slot.start : m), 99)
              const maxEnd = g.items.reduce((m, x) => (x.slot.end > m ? x.slot.end : m), 0)
              const top = (minStart - 1) * (rowH + 6)
              const height = (maxEnd - minStart + 1) * rowH + (maxEnd - minStart) * 6
              return (
                <View
                  key={'cluster-' + g.key}
                  className={
                    'course-card cluster' +
                    (first.slot.day >= 6 ? ' weekend' : '') +
                    (first.off ? ' off-week' : '')
                  }
                  style={{
                    left: 'calc(' + (ci * colW).toFixed(4) + '% + 1.5px)',
                    width: 'calc(' + colW.toFixed(4) + '% - 3px)',
                    top: Taro.pxTransform(top),
                    height: Taro.pxTransform(height),
                    borderRadius: cornerRadius + 'px',
                    background: jelly(pal[first.course.colorIdx % pal.length], cardAlpha, theme.dark, bgMode === 'image' && !!bgUrl)
                  }}
                  onClick={() => {
                    setOverlapCourses(unique)
                    setShowOverlap(true)
                  }}
                >
                  <Text className='cc-name'>{first.course.name}</Text>
                  <Text className='cc-room'>{'同时段 ' + unique.length + ' 段'}</Text>
                  <View className='cc-plus'>
                    <Text>{'+' + (unique.length - 1)}</Text>
                  </View>
                </View>
              )
            })}
          </View>
        </View>
      </ScrollView>

      <Sheet show={showWeeks} title='选择教学周' onClose={() => setShowWeeks(false)}>
        <View className='week-sheet-head'>
          <Text className='week-sheet-hint'>{semester.name} · 共 {semester.totalWeeks} 周</Text>
          <View className='txt-btn' onClick={() => { switchWeek(todayWeek - week); setShowWeeks(false) }}>回到本周</View>
        </View>
        <View className='week-picker'>
          {Array.from({ length: semester.totalWeeks }, (_, i) => i + 1).map(target => (
            <View
              key={target}
              className={'week-option' + (target === week ? ' selected' : '')}
              onClick={() => { switchWeek(target - week); setShowWeeks(false) }}
            >
              <Text className='week-option-number'>{target}</Text>
              <Text className='week-option-caption'>{target === todayWeek ? '本周' : '第 ' + target + ' 周'}</Text>
            </View>
          ))}
        </View>
      </Sheet>

      <Sheet show={showDay} title={selectedDate.getMonth() + 1 + '月' + selectedDate.getDate() + '日 · ' + WEEKDAYS[selectedDay - 1]} onClose={() => setShowDay(false)}>
        <Text className='day-sheet-summary'>
          {isHoliday(selectedDay) ? '今天为节假日，课程暂停上课。' : selectedCount ? '共 ' + selectedCount + ' 次课程安排，点击卡片查看完整信息。' : '没有课程安排，可以留一点时间给阅读、研究与休息。'}
        </Text>
        {selectedSlots.map((item, i) => {
          const time = slotClock(item.slot, semester)
          return (
            <View
              key={'day-' + item.course.id + '-' + item.slot.start + '-' + i}
              className='day-course-card'
              onClick={() => { setShowDay(false); setDetailCourse(item.course); setShowDetail(true) }}
            >
              <View className='day-course-time'>
                <Text>{time.start || '第' + item.slot.start + '节'}</Text>
                <Text className='day-course-end'>{time.end || '时间待补充'}</Text>
              </View>
              <View className='day-course-dot' style={{ background: pal[item.course.colorIdx % pal.length] }} />
              <View className='day-course-copy'>
                <Text className='day-course-name'>{item.course.name}</Text>
                <Text className='day-course-meta'>{item.course.teacher || '教师待定'} · {item.course.room || '地点待定'}</Text>
                <Text className='day-course-meta'>{item.slot.start}-{item.slot.end}节 · {item.course.category}{isHoliday(selectedDay) ? ' · 节假日停课' : ''}</Text>
              </View>
              <Image className='icon-img-16' src={theme.dark ? arrowRightDark : arrowRightLight} />
            </View>
          )
        })}
      </Sheet>

      <Sheet show={showOverlap} title='同时段课程' onClose={() => setShowOverlap(false)}>
        <Text className='ov-tip'>这些课程安排在同一时段，点击查看详情</Text>
        {overlapCourses.map((c, i) => (
          <View
            key={c.id + '-' + i}
            className='ov-row'
            onClick={() => {
              setShowOverlap(false)
              setDetailCourse(c)
              setShowDetail(true)
            }}
          >
            <View
              className='ov-dot'
              style={{ background: pal[c.colorIdx % pal.length] }}
            />
            <View className='ov-info'>
              <Text className='ov-name'>{c.name}</Text>
              <Text className='ov-meta'>{c.teacher + ' · ' + c.room}</Text>
            </View>
            <Text className='ov-slot'>{slotTimeLabel(c, semester)}</Text>
          </View>
        ))}
      </Sheet>

      <AddCourseSheet
        show={showAdd}
        course={editingCourse}
        onClose={() => setShowAdd(false)}
        onSaved={() => toast.show(editingCourse ? '课程已更新' : '课程已添加')}
      />
      <DetailSheet
        show={showDetail}
        course={detailCourse}
        onClose={() => setShowDetail(false)}
        onEdit={openEdit}
        onDelete={handleDelete}
      />
      <SettingsSheet show={showSettings} onClose={() => setShowSettings(false)} />
      <Toast text={toast.text} />
      <Canvas type='2d' id='exportCanvas' canvasId='exportCanvas' className='export-canvas' />
    </PageShell>
  )
}
