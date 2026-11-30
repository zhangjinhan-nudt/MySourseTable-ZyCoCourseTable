import { useEffect, useState } from 'react'
import { View, Text, Image, ScrollView, Switch, Picker, Slider, Input } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { useApp } from '../../store/AppContext'
import { autoWeekOf, fmtYmd, timePlus } from '../../utils/date'
import { getLayoutMetrics } from '../../utils/layout'
import Sheet from '../../components/Sheet'
import SettingsSheet from '../../components/SettingsSheet'
import PageShell from '../../components/PageShell'
import { Toast, useToast } from '../../components/Toast'

import arrowLeftLight from '../../assets/icons/arrow_left_light.png'
import arrowLeftDark from '../../assets/icons/arrow_left_dark.png'

import './index.scss'

const ROW_OPTS = [
  { h: 52, label: '紧凑' },
  { h: 64, label: '标准' },
  { h: 80, label: '宽松' }
]

export default function SettingsPage() {
  const {
    theme,
    semester,
    semesters,
    setCurrentSemester,
    addSemester,
    updateSemester,
    todayWeek,
    weekOffset,
    correctWeek,
    rowH,
    setRowH,
    cornerRadius,
    setCornerRadius,
    showSat,
    setShowSat,
    showSun,
    setShowSun,
    showNonCurrentWeek,
    setShowNonCurrentWeek,
    simpleMode,
    setSimpleMode,
    courses
  } = useApp()
  const toast = useToast()
  const [metrics] = useState(getLayoutMetrics)
  const [nameDraft, setNameDraft] = useState(semester.name)
  const [showTimes, setShowTimes] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [newName, setNewName] = useState('')
  const [newCopy, setNewCopy] = useState(false)

  useEffect(() => {
    setNameDraft(semester.name)
  }, [semester.id, semester.name])

  const goBack = () => {
    Taro.navigateBack({ delta: 1 }).catch(() => {
      Taro.switchTab({ url: '/pages/index/index' })
    })
  }

  const saveName = () => {
    const v = nameDraft.trim()
    if (v && v !== semester.name) updateSemester({ name: v })
    else setNameDraft(semester.name)
  }

  const changePeriods = (delta: number) => {
    const n = Math.min(15, Math.max(5, semester.periodsPerDay + delta))
    if (n === semester.periodsPerDay) return
    const times = semester.periodTimes.slice(0, n).map(t => ({ start: t.start, end: t.end }))
    while (times.length < n) {
      const last = times[times.length - 1] || { start: '08:00', end: '08:45' }
      const start = timePlus(last.end, 10)
      times.push({ start, end: timePlus(start, 45) })
    }
    updateSemester({ periodsPerDay: n, periodTimes: times })
  }

  const changeWeeks = (delta: number) => {
    const n = Math.min(30, Math.max(10, semester.totalWeeks + delta))
    if (n !== semester.totalWeeks) updateSemester({ totalWeeks: n })
  }

  const changeTime = (idx: number, key: 'start' | 'end', value: string) => {
    const times = semester.periodTimes.map((t, i) => {
      if (i !== idx) return { start: t.start, end: t.end }
      return key === 'start' ? { start: value, end: t.end } : { start: t.start, end: value }
    })
    updateSemester({ periodTimes: times })
  }

  const addHoliday = (d: string) => {
    if (semester.holidays.indexOf(d) >= 0) {
      toast.show('该日期已在节假日中')
      return
    }
    const list = semester.holidays.concat([d]).sort()
    updateSemester({ holidays: list })
  }

  const removeHoliday = (d: string) => {
    updateSemester({ holidays: semester.holidays.filter(x => x !== d) })
  }

  const openCreate = (copy: boolean) => {
    const now = new Date()
    setNewName(now.getFullYear() + '年' + (now.getMonth() >= 7 ? '秋季' : '春季') + '学期')
    setNewCopy(copy)
    setShowNew(true)
  }

  const createSemester = () => {
    const name = newName.trim()
    if (!name) {
      toast.show('请输入课表名称')
      return
    }
    addSemester(name, newCopy)
    setShowNew(false)
    toast.show('已创建并切换')
  }

  const autoWeek = autoWeekOf(semester)

  return (
    <PageShell>
      <View className='st-header' style={{ paddingTop: metrics.contentTop + 'px' }}>
        <View className='st-nav' style={{ height: metrics.navRowH + 'px' }}>
          <View className='st-back' onClick={goBack}>
            <Image className='icon-img-16' src={theme.dark ? arrowLeftDark : arrowLeftLight} />
          </View>
          <Text className='st-title'>课表设置</Text>
          <View className='st-back ghost' />
        </View>
      </View>

      <ScrollView scrollY className='st-scroll'>
        <View className='st-inner'>
          <View className='card'>
            <View className='card-title'>课表名称</View>
            <Input
              className='st-name-input'
              value={nameDraft}
              onInput={e => setNameDraft(e.detail.value)}
              onBlur={saveName}
              maxlength={20}
              placeholder='请输入课表名称'
              placeholderClass='f-ph'
            />
          </View>

          <View className='card'>
            <View className='card-title'>课表数据</View>

            <View className='st-row'>
              <Text className='st-k'>开学时间</Text>
              <Picker
                mode='date'
                value={semester.startDate}
                start='2020-01-01'
                end='2035-12-31'
                onChange={e => updateSemester({ startDate: String(e.detail.value) })}
              >
                <Text className='st-link'>{semester.startDate}</Text>
              </Picker>
            </View>

            <View className='st-row'>
              <Text className='st-k'>每周起始日</Text>
              <View className='st-seg'>
                <View
                  className={'st-seg-item' + (semester.weekStart === 1 ? ' on' : '')}
                  onClick={() => updateSemester({ weekStart: 1 })}
                >
                  周一
                </View>
                <View
                  className={'st-seg-item' + (semester.weekStart === 0 ? ' on' : '')}
                  onClick={() => updateSemester({ weekStart: 0 })}
                >
                  周日
                </View>
              </View>
            </View>

            <View className='st-row'>
              <Text className='st-k'>一天课程节数</Text>
              <View className='st-stepper'>
                <View className='st-step-btn' onClick={() => changePeriods(-1)}>
                  −
                </View>
                <Text className='st-step-val'>{semester.periodsPerDay} 节</Text>
                <View className='st-step-btn' onClick={() => changePeriods(1)}>
                  ＋
                </View>
              </View>
            </View>

            <View className='st-row'>
              <Text className='st-k'>学期周数</Text>
              <View className='st-stepper'>
                <View className='st-step-btn' onClick={() => changeWeeks(-1)}>
                  −
                </View>
                <Text className='st-step-val'>{semester.totalWeeks} 周</Text>
                <View className='st-step-btn' onClick={() => changeWeeks(1)}>
                  ＋
                </View>
              </View>
            </View>

            <View className='st-row'>
              <Text className='st-k'>当前周</Text>
              <View className='st-stepper'>
                <View className='st-step-btn' onClick={() => correctWeek(todayWeek - 1)}>
                  −
                </View>
                <Text className='st-step-val'>第 {todayWeek} 周</Text>
                <View className='st-step-btn' onClick={() => correctWeek(todayWeek + 1)}>
                  ＋
                </View>
              </View>
            </View>
            <Text className='st-note'>
              根据开学时间自动计算为第 {autoWeek} 周，可手动校正（偏移 {weekOffset >= 0 ? '+' : ''}
              {weekOffset} 周）
            </Text>

            <View className='st-row tap' onClick={() => setShowTimes(true)}>
              <Text className='st-k'>上课时间</Text>
              <Text className='st-link'>自定义每节起止 ›</Text>
            </View>

            <View
              className='st-row tap'
              onClick={() => Taro.navigateTo({ url: '/pages/courses/index' })}
            >
              <Text className='st-k'>管理已添加课程</Text>
              <Text className='st-link'>{courses.length} 门 ›</Text>
            </View>
          </View>

          <View className='card'>
            <View className='card-title'>节假日</View>
            <View className='st-holidays'>
              {semester.holidays.length === 0 ? (
                <Text className='st-note'>暂无节假日，添加后当天课程会以红色日期提示</Text>
              ) : (
                semester.holidays.map(d => (
                  <View key={d} className='st-holiday-chip' onClick={() => removeHoliday(d)}>
                    <Text>{d}</Text>
                    <Text className='x'>×</Text>
                  </View>
                ))
              )}
            </View>
            <Picker
              mode='date'
              value={fmtYmd(new Date())}
              start='2020-01-01'
              end='2035-12-31'
              onChange={e => addHoliday(String(e.detail.value))}
            >
              <View className='st-btn inline'>＋ 添加节假日</View>
            </Picker>
          </View>

          <View className='card'>
            <View className='card-title'>课表外观</View>

            <View className='st-row'>
              <Text className='st-k'>显示周六</Text>
              <Switch
                checked={showSat}
                color={theme.primary}
                onChange={e => setShowSat(e.detail.value)}
              />
            </View>
            <View className='st-row'>
              <Text className='st-k'>显示周日</Text>
              <Switch
                checked={showSun}
                color={theme.primary}
                onChange={e => setShowSun(e.detail.value)}
              />
            </View>
            <View className='st-row'>
              <Text className='st-k'>显示非本周课程</Text>
              <Switch
                checked={showNonCurrentWeek}
                color={theme.primary}
                onChange={e => setShowNonCurrentWeek(e.detail.value)}
              />
            </View>
            <View className='st-row'>
              <Text className='st-k'>简洁模式</Text>
              <Switch
                checked={simpleMode}
                color={theme.primary}
                onChange={e => setSimpleMode(e.detail.value)}
              />
            </View>

            <View className='st-row'>
              <Text className='st-k'>课程格子高度</Text>
              <View className='st-seg'>
                {ROW_OPTS.map(o => (
                  <View
                    key={o.h}
                    className={'st-seg-item' + (rowH === o.h ? ' on' : '')}
                    onClick={() => setRowH(o.h)}
                  >
                    {o.label}
                  </View>
                ))}
              </View>
            </View>

            <View className='st-row'>
              <Text className='st-k'>格子圆角半径</Text>
              <Text className='st-link'>{cornerRadius}px</Text>
            </View>
            <Slider
              min={4}
              max={24}
              value={cornerRadius}
              activeColor={theme.primary}
              backgroundColor={theme.surface2}
              blockSize={16}
              onChange={e => setCornerRadius(e.detail.value)}
              onChanging={e => setCornerRadius(e.detail.value)}
            />

            <View className='st-row tap' onClick={() => setShowMore(true)}>
              <Text className='st-k'>主题配色 / 背景 / 透明度</Text>
              <Text className='st-link'>更多外观 ›</Text>
            </View>
          </View>

          <View className='card'>
            <View className='card-title'>我的课表</View>
            {semesters.map(s => (
              <View
                key={s.id}
                className={'st-sem' + (s.id === semester.id ? ' on' : '')}
                onClick={() => {
                  setCurrentSemester(s.id)
                  toast.show('已切换到「' + s.name + '」')
                }}
              >
                <View className='st-sem-dot' />
                <View className='st-sem-info'>
                  <Text className='st-sem-name'>{s.name}</Text>
                  <Text className='st-sem-sub'>
                    {s.startDate} · {s.totalWeeks} 周 · {s.periodsPerDay} 节/天
                  </Text>
                </View>
                {s.id === semester.id ? <Text className='st-sem-tag'>当前</Text> : null}
              </View>
            ))}
            <View className='st-btn-row'>
              <View className='st-btn' onClick={() => openCreate(false)}>
                新建空白课表
              </View>
              <View className='st-btn' onClick={() => openCreate(true)}>
                复制当前课表
              </View>
            </View>
          </View>

          <Text className='st-foot'>设置修改后立即生效并自动保存</Text>
        </View>
      </ScrollView>

      <Sheet show={showTimes} title='上课时间' onClose={() => setShowTimes(false)}>
        <Text className='st-note'>依次设置每节课的开始与结束时间</Text>
        {Array.from({ length: semester.periodsPerDay }, (_, i) => {
          const t = semester.periodTimes[i] || { start: '08:00', end: '08:45' }
          return (
            <View key={i} className='st-time-row'>
              <Text className='st-time-idx'>第 {i + 1} 节</Text>
              <Picker
                mode='time'
                value={t.start}
                onChange={e => changeTime(i, 'start', String(e.detail.value))}
              >
                <View className='st-time-pick'>
                  <Text>{t.start}</Text>
                </View>
              </Picker>
              <Text className='st-time-dash'>—</Text>
              <Picker
                mode='time'
                value={t.end}
                onChange={e => changeTime(i, 'end', String(e.detail.value))}
              >
                <View className='st-time-pick'>
                  <Text>{t.end}</Text>
                </View>
              </Picker>
            </View>
          )
        })}
      </Sheet>

      <SettingsSheet show={showMore} onClose={() => setShowMore(false)} hideMore />

      <Sheet
        show={showNew}
        title={newCopy ? '复制当前课表' : '新建课表'}
        onClose={() => setShowNew(false)}
        footer={
          <>
            <View className='btn ghost' onClick={() => setShowNew(false)}>
              取消
            </View>
            <View className='btn primary' onClick={createSemester}>
              创建
            </View>
          </>
        }
      >
        <Text className='f-label'>课表名称</Text>
        <Input
          className='f-input'
          value={newName}
          onInput={e => setNewName(e.detail.value)}
          placeholder='如 2027年春季学期'
          placeholderClass='f-ph'
          maxlength={20}
        />
        <Text className='st-note'>
          {newCopy
            ? '将复用当前课表的上课时间、节数、起始日设置，并复制全部未删除课程。'
            : '将复用当前课表的上课时间、节数、起始日设置，课程为空。'}
        </Text>
      </Sheet>

      <Toast text={toast.text} />
    </PageShell>
  )
}
