import { useState } from 'react'
import { View, Text, Image, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { useApp } from '../../store/AppContext'
import { WEEKDAYS } from '../../constants'
import type { Course } from '../../constants'
import { fmtYmd } from '../../utils/date'
import { expandCourse, slotTimeLabel } from '../../utils/courseLayout'
import { courseDateSummary } from '../../utils/courseEditing'
import { getLayoutMetrics } from '../../utils/layout'
import AddCourseSheet from '../../components/AddCourseSheet'
import PageShell from '../../components/PageShell'
import { Toast, useToast } from '../../components/Toast'

import arrowLeftLight from '../../assets/icons/arrow_left_light.png'
import arrowLeftDark from '../../assets/icons/arrow_left_dark.png'

import './index.scss'

export default function CoursesPage() {
  const {
    theme,
    semester,
    allCourses,
    deleteCourse,
    restoreCourse,
    purgeCourse
  } = useApp()
  const toast = useToast()
  const [metrics] = useState(getLayoutMetrics)
  const [tab, setTab] = useState<'active' | 'deleted'>('active')
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState<Course | null>(null)

  const mine = allCourses.filter(c => c.semesterId === semester.id)
  const active = mine
    .filter(c => !c.deletedAt)
    .sort((a, b) => a.day - b.day || a.start - b.start)
  const deleted = mine
    .filter(c => !!c.deletedAt)
    .sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0))

  const goBack = () => {
    Taro.navigateBack({ delta: 1 }).catch(() => {
      Taro.switchTab({ url: '/pages/index/index' })
    })
  }

  const openAdd = () => {
    setEditing(null)
    setShowAdd(true)
  }

  const openEdit = (c: Course) => {
    setEditing(c)
    setShowAdd(true)
  }

  const confirmDelete = (c: Course) => {
    Taro.showModal({
      title: '删除课程',
      content: '确定删除「' + c.name + '」吗？删除后可在「已删除」中恢复。',
      confirmText: '删除',
      confirmColor: '#D6524A'
    }).then(res => {
      if (res.confirm) {
        deleteCourse(c.id)
        toast.show('已移到已删除课程')
      }
    })
  }

  const confirmPurge = (c: Course) => {
    Taro.showModal({
      title: '彻底删除',
      content: '「' + c.name + '」将被永久删除，无法恢复。',
      confirmText: '彻底删除',
      confirmColor: '#D6524A'
    }).then(res => {
      if (res.confirm) {
        purgeCourse(c.id)
        toast.show('已彻底删除')
      }
    })
  }

  const slotText = (c: Course) =>
    Array.from(new Set(expandCourse(c)
      .map(s => WEEKDAYS[s.day - 1] + ' ' + slotTimeLabel(s, semester) + ' · ' + (s.room || '教室待补充') + ' · ' + (s.teacher || '教师待补充'))))
      .join('；')

  return (
    <PageShell>
      <View className='cs-header' style={{ paddingTop: metrics.contentTop + 'px' }}>
        <View className='cs-nav' style={{ height: metrics.navRowH + 'px' }}>
          <View className='cs-back' onClick={goBack}>
            <Image className='icon-img-16' src={theme.dark ? arrowLeftDark : arrowLeftLight} />
          </View>
          <Text className='cs-title'>课程管理</Text>
          <View className='cs-back ghost' />
        </View>
        <Text className='cs-sub'>{semester.name}</Text>
        <View className='cs-tabs'>
          <View
            className={'cs-tab' + (tab === 'active' ? ' on' : '')}
            onClick={() => setTab('active')}
          >
            全部课程 {active.length}
          </View>
          <View
            className={'cs-tab' + (tab === 'deleted' ? ' on' : '')}
            onClick={() => setTab('deleted')}
          >
            已删除 {deleted.length}
          </View>
        </View>
      </View>

      <ScrollView scrollY className='cs-scroll'>
        {tab === 'active' ? (
          active.length === 0 ? (
            <View className='cs-empty'>还没有课程，点击下方按钮添加</View>
          ) : (
            active.map(c => (
              <View key={c.id} className='card cs-row'>
                <View
                  className='cs-dot'
                  style={{ background: theme.palette[c.colorIdx % theme.palette.length] }}
                />
                <View className='cs-main'>
                  <Text className='cs-name'>{c.name}</Text>
                  <Text className='cs-meta'>
                    {slotText(c)}
                  </Text>
                  <Text className='cs-meta2'>
                    {c.category} · {c.creditPending ? '学分待补充' : c.credit + ' 学分'}
                  </Text>
                  <Text className='cs-meta2'>{courseDateSummary(c)}</Text>
                </View>
                <View className='cs-ops'>
                  <Text className='cs-op' onClick={() => openEdit(c)}>
                    编辑
                  </Text>
                  <Text className='cs-op danger' onClick={() => confirmDelete(c)}>
                    删除
                  </Text>
                </View>
              </View>
            ))
          )
        ) : deleted.length === 0 ? (
          <View className='cs-empty'>回收站为空</View>
        ) : (
          deleted.map(c => (
            <View key={c.id} className='card cs-row'>
              <View
                className='cs-dot'
                style={{ background: theme.palette[c.colorIdx % theme.palette.length] }}
              />
              <View className='cs-main'>
                <Text className='cs-name'>{c.name}</Text>
                <Text className='cs-meta'>{slotText(c)}</Text>
                <Text className='cs-meta2'>{c.creditPending ? '学分待补充' : c.credit + ' 学分'} · {courseDateSummary(c)}</Text>
                <Text className='cs-meta2'>
                  删除于 {c.deletedAt ? fmtYmd(new Date(c.deletedAt)) : '—'}
                </Text>
              </View>
              <View className='cs-ops'>
                <Text
                  className='cs-op'
                  onClick={() => {
                    restoreCourse(c.id)
                    toast.show('已恢复课程')
                  }}
                >
                  恢复
                </Text>
                <Text className='cs-op danger' onClick={() => confirmPurge(c)}>
                  彻底删除
                </Text>
              </View>
            </View>
          ))
        )}

        {tab === 'active' ? (
          <View className='cs-add' onClick={openAdd}>
            ＋ 添加课程
          </View>
        ) : null}
      </ScrollView>

      <AddCourseSheet
        show={showAdd}
        course={editing}
        onClose={() => setShowAdd(false)}
        onSaved={() => toast.show(editing ? '课程已更新' : '课程已添加')}
      />
      <Toast text={toast.text} />
    </PageShell>
  )
}
