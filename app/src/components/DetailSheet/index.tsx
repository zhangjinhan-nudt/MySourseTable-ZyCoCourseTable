import { useEffect, useState } from 'react'
import { View, Text } from '@tarojs/components'

import { useApp } from '../../store/AppContext'
import { WEEKDAYS } from '../../constants'
import type { Course } from '../../constants'
import { expandCourse, slotClock, slotTimeLabel } from '../../utils/courseLayout'
import { courseDateSummary, isDateBasedCourse, slotDatesLabel } from '../../utils/courseEditing'
import Sheet from '../Sheet'
import './index.scss'

interface DetailSheetProps {
  show: boolean
  course: Course | null
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
}

export default function DetailSheet({ show, course, onClose, onEdit, onDelete }: DetailSheetProps) {
  const { theme, semester, allCourses } = useApp()
  const pal = theme.palette
  // 点击课表传来的是当前课次，完整分段排课仍从原始课程读取。
  const original = course ? allCourses.find(item => item.id === course.id) || course : null
  const slots = original ? expandCourse(original) : []
  const dated = isDateBasedCourse(original)
  const [expandedDates, setExpandedDates] = useState<number[]>([])
  const courseId = course ? course.id : null
  useEffect(() => { setExpandedDates([]) }, [show, courseId])

  const catText = course ? course.category + (course.sub ? ' · ' + course.sub : '') : ''
  const rows: [string, string][] = course
    ? [
        ['当前教师', course.teacher || '待补充'],
        ['当前教室', course.room || '待补充'],
        ['学分', course.creditPending ? '待补充' : course.credit + ' 学分'],
        ['类别', catText],
        [dated ? '上课日期' : '周次', original ? courseDateSummary(original) : ''],
        ['备注', course.note || '无']
      ]
    : []

  const footer = (
    <>
      <View className='btn ghost' onClick={onEdit}>
        编辑
      </View>
      <View className='btn danger' onClick={onDelete}>
        删除
      </View>
    </>
  )

  return (
    <Sheet show={show} title='课程详情' onClose={onClose} footer={footer}>
      {course ? (
        <View className='course-detail'>
          <View className='d-hero'>
            <View className='d-dot' style={{ background: pal[course.colorIdx % pal.length] }} />
            <View>
              <View className='d-name'>{course.name}</View>
              <View className='d-cat'>{catText}</View>
            </View>
          </View>
          <View>
            {rows.map(([k, v]) => (
              <View key={k} className='d-row'>
                <Text className='k'>{k}</Text>
                <Text className='v'>{v}</Text>
              </View>
            ))}
          </View>
          <View className='course-detail-schedule'>
            <Text className='course-detail-schedule-title'>完整排课 · {slots.length} 段</Text>
            {slots.map((slot, index) => {
              const dates = Array.from(new Set(slot.dates || [])).sort()
              const expanded = expandedDates.indexOf(index) >= 0
              return <View className='course-detail-slot' key={index}>
                <Text className='course-detail-time'>{WEEKDAYS[slot.day - 1]} · {slotTimeLabel(slot, semester)}</Text>
                {slotClock(slot, semester).known ? <Text className='course-detail-slot-meta'>第 {slot.start}–{slot.end} 节</Text> : null}
                <Text className='course-detail-slot-meta'>{slot.teacher || '教师待补充'} · {slot.room || '教室待补充'}</Text>
                <Text className='course-detail-slot-meta'>{Array.isArray(slot.dates) ? slotDatesLabel(slot) : original ? original.weeksText : ''}</Text>
                {dates.length > 1 ? <View className='course-detail-dates-toggle' onClick={() => setExpandedDates(prev => expanded ? prev.filter(value => value !== index) : prev.concat(index))}>
                  {expanded ? '收起具体日期' : '查看 ' + dates.length + ' 个具体日期'}
                </View> : null}
                {expanded ? <Text className='course-detail-dates'>{dates.join('、')}</Text> : null}
              </View>
            })}
          </View>
        </View>
      ) : null}
    </Sheet>
  )
}
