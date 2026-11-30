import { useEffect, useRef, useState } from 'react'
import { View, Text, Input, Textarea, Picker } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { useApp } from '../../store/AppContext'
import { CATEGORIES, WEEKDAYS } from '../../constants'
import type { Course } from '../../constants'
import { expandCourse, slotTimeLabel } from '../../utils/courseLayout'
import { buildCourseEditPayload, isDateBasedCourse, slotDatesLabel } from '../../utils/courseEditing'
import Sheet from '../Sheet'
import './index.scss'

interface AddCourseSheetProps {
  show: boolean
  course?: Course | null
  onClose: () => void
  onSaved: () => void
}

export default function AddCourseSheet({ show, course, onClose, onSaved }: AddCourseSheetProps) {
  const { theme, semester, addCourse, updateCourse } = useApp()
  const [name, setName] = useState('')
  const [teacher, setTeacher] = useState('')
  const [room, setRoom] = useState('')
  const [credit, setCredit] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [colorIdx, setColorIdx] = useState(0)
  const [day, setDay] = useState(0)
  const [start, setStart] = useState(0)
  const [end, setEnd] = useState(1)
  const [parity, setParity] = useState<'all' | 'odd'>('all')
  const [note, setNote] = useState('')
  const [replaceSchedule, setReplaceSchedule] = useState(false)
  const active = useRef(false)
  const confirming = useRef(false)
  const dated = isDateBasedCourse(course)
  const existingSlots = course ? expandCourse(course) : []
  const keepMultiple = !!course && existingSlots.length > 1 && !replaceSchedule
  const scheduleLocked = dated || keepMultiple
  const teacherChanged = !!course && teacher.trim() !== course.teacher.trim()
  const roomChanged = !!course && room.trim() !== course.room.trim()

  const periodCount = semester.periodsPerDay
  const startOpts = Array.from({ length: periodCount }, (_, i) => `第 ${i + 1} 节开始`)
  const endOpts = Array.from({ length: periodCount }, (_, i) => `第 ${i + 1} 节结束`)

  // 打开时预填（编辑）或清空（新增）
  useEffect(() => {
    active.current = show
    if (!show) return
    const c = course || null
    setName(c ? c.name : '')
    setTeacher(c ? c.teacher : '')
    setRoom(c ? c.room : '')
    setCredit(c && !c.creditPending ? String(c.credit) : '')
    setCategory(c ? c.category : CATEGORIES[0])
    setColorIdx(c ? c.colorIdx : 0)
    const slot = c ? expandCourse(c)[0] : null
    setDay(slot ? slot.day - 1 : 0)
    setStart(slot ? slot.start - 1 : 0)
    setEnd(slot ? slot.end - 1 : 1)
    setParity(c ? c.parity : 'all')
    setNote(c ? c.note : '')
    setReplaceSchedule(false)
  }, [show, course])

  // 节数减少时收缩选择范围
  useEffect(() => {
    if (start > periodCount - 1) setStart(periodCount - 1)
    if (end > periodCount - 1) setEnd(periodCount - 1)
  }, [periodCount, start, end])

  const save = () => {
    if (!active.current || confirming.current) return
    try {
      const payload = buildCourseEditPayload(course, { name, teacher, room, credit, category, colorIdx, note, day: day + 1, start: start + 1, end: end + 1, parity }, semester, replaceSchedule)
      if (course) updateCourse({ ...course, ...payload })
      else addCourse(payload)
      active.current = false
      onSaved()
      onClose()
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '课程保存失败，请重试', icon: 'none' })
    }
  }
  const requestSingleSchedule = async () => {
    if (confirming.current || dated) return
    confirming.current = true
    try {
      const result = await Taro.showModal({ title: '改为单一时段', content: '保存后，原来的 ' + existingSlots.length + ' 个时段将替换为你选择的一个时段。课程名称、学分等信息保留。', confirmText: '继续修改', cancelText: '保留原排课' })
      if (result.confirm && active.current) setReplaceSchedule(true)
    } catch {
      Taro.showToast({ title: '未更改原排课，请重试', icon: 'none' })
    } finally { confirming.current = false }
  }

  const footer = (
    <>
      <View className='btn ghost' onClick={onClose}>
        取消
      </View>
      <View className='btn primary course-edit-save' onClick={save}>
        保存
      </View>
    </>
  )

  return (
    <Sheet show={show} title={course ? '编辑课程' : '添加课程'} onClose={onClose} footer={footer}>
      <Text className='f-label'>课程名称</Text>
      <Input
        className='f-input course-edit-name'
        value={name}
        onInput={e => setName(e.detail.value)}
        placeholder='请输入课程名称'
        placeholderClass='f-ph'
      />

      <View className='f-row'>
        <View>
          <Text className='f-label'>教师</Text>
          <Input
            className='f-input course-edit-teacher'
            value={teacher}
            onInput={e => setTeacher(e.detail.value)}
            placeholder='授课教师'
            placeholderClass='f-ph'
          />
        </View>
        <View>
          <Text className='f-label'>教室</Text>
          <Input
            className='f-input course-edit-room'
            value={room}
            onInput={e => setRoom(e.detail.value)}
            placeholder='如 A-301'
            placeholderClass='f-ph'
          />
        </View>
      </View>
      {course && (dated || existingSlots.length > 1) ? <Text className='course-edit-note'>
        {teacherChanged || roomChanged ? '保存后，新' + (teacherChanged && roomChanged ? '教师和教室' : teacherChanged ? '教师' : '教室') + '将应用到全部课次。' : '各课次的教师与教室会保留；修改上方字段后，新值将应用到全部课次。'}
      </Text> : null}

      <Text className='f-label'>学分</Text>
      <Input
        className='f-input course-edit-credit'
        type='digit'
        value={credit}
        onInput={e => setCredit(e.detail.value)}
        placeholder='待补充，可留空；如 3'
        placeholderClass='f-ph'
      />
      <Text className='course-edit-note'>留空表示学分待补充；填写 0 表示已确认零学分。</Text>

      <Text className='f-label'>类别</Text>
      <View className='chips'>
        {CATEGORIES.map(cat => (
          <View
            key={cat}
            className={'chip' + (category === cat ? ' on' : '')}
            onClick={() => setCategory(cat)}
          >
            {cat}
          </View>
        ))}
      </View>

      {!scheduleLocked ? <><Text className='f-label'>开课周次</Text>
      <View className='chips'>
        <View className={'chip' + (parity === 'all' ? ' on' : '')} onClick={() => { setParity('all'); setReplaceSchedule(true) }}>
          每周
        </View>
        <View className={'chip' + (parity === 'odd' ? ' on' : '')} onClick={() => { setParity('odd'); setReplaceSchedule(true) }}>
          仅单周
        </View>
      </View></> : null}

      <Text className='f-label'>卡片颜色</Text>
      <View className='swatches'>
        {theme.palette.map((color, i) => (
          <View
            key={i}
            className={'swatch' + (colorIdx % theme.palette.length === i ? ' on' : '')}
            style={{ background: color }}
            onClick={() => setColorIdx(i)}
          />
        ))}
      </View>

      <Text className='f-label'>上课时段</Text>
      {scheduleLocked ? <View className='course-edit-schedule'>
        <Text className='course-edit-schedule-title'>{dated ? '按具体日期排课' : '保留全部上课时段'} · {existingSlots.length} 段</Text>
        {existingSlots.map((slot, i) => <View className='course-edit-slot' key={i}>
          <Text className='course-edit-slot-time'>{WEEKDAYS[slot.day - 1]} · 第 {slot.start}–{slot.end} 节 · {slotTimeLabel(slot, semester)}</Text>
          <Text>{Array.isArray(slot.dates) ? slotDatesLabel(slot) : course ? course.weeksText : ''}</Text>
          <Text>{(slot.teacher !== undefined ? slot.teacher : course ? course.teacher : '') || '教师待补充'} · {(slot.room !== undefined ? slot.room : course ? course.room : '') || '教室待补充'}</Text>
        </View>)}
        <Text className='course-edit-note'>保存课程信息会保留以上全部排课{dated ? '日期、真实时间和阶段安排' : '时段'}。</Text>
        {!dated ? <View className='course-edit-replace-schedule' onClick={requestSingleSchedule}>改为单一时段</View> : null}
      </View> : <><View className='f-row'>
        <View>
          <Picker
            mode='selector'
            range={WEEKDAYS}
            value={day}
            onChange={e => { setDay(Number(e.detail.value)); setReplaceSchedule(true) }}
          >
            <View className='f-input pick'>
              <Text>{WEEKDAYS[day]}</Text>
            </View>
          </Picker>
        </View>
        <View>
          <Picker
            mode='selector'
            range={startOpts}
            value={Math.min(start, periodCount - 1)}
            onChange={e => {
              const v = Number(e.detail.value)
              setStart(v)
              setReplaceSchedule(true)
              if (v > end) setEnd(v)
            }}
          >
            <View className='f-input pick'>
              <Text>{startOpts[Math.min(start, periodCount - 1)]}</Text>
            </View>
          </Picker>
        </View>
        <View>
          <Picker
            mode='selector'
            range={endOpts}
            value={Math.min(end, periodCount - 1)}
            onChange={e => {
              const v = Number(e.detail.value)
              setEnd(v)
              setReplaceSchedule(true)
              if (v < start) setStart(v)
            }}
          >
            <View className='f-input pick'>
              <Text>{endOpts[Math.min(end, periodCount - 1)]}</Text>
            </View>
          </Picker>
        </View>
      </View>{course && existingSlots.length > 1 ? <View className='course-edit-keep-schedule' onClick={() => setReplaceSchedule(false)}>取消重排，保留原来的多个时段</View> : null}</>}

      <Text className='f-label'>备注</Text>
      <Textarea
        className='f-textarea course-edit-note-input'
        value={note}
        onInput={e => setNote(e.detail.value)}
        placeholder='选填，如作业要求、线上会议号等'
        placeholderClass='f-ph'
        maxlength={Math.max(200, course ? course.note.length : 0)}
      />
    </Sheet>
  )
}
