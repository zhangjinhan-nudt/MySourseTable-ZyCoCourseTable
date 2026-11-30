import { useEffect, useRef, useState } from 'react'
import { View, Text, Input, Textarea, Picker } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import Sheet from '../Sheet'
import { agendaPickerRange, createAgendaStore, validAgendaDate } from '../../utils/agenda'
import type { AgendaDraft, AgendaItem } from '../../utils/agenda'
import './index.scss'

interface Props { date: string; onSheetChange?: (open: boolean) => void }
const store = createAgendaStore({ read: key => Taro.getStorageSync(key), write: (key, value) => Taro.setStorageSync(key, value) })
const blankDraft = (date: string): AgendaDraft => ({ kind: 'event', title: '', date, time: '', location: '', note: '' })
const localDate = () => {
  const value = new Date()
  return value.getFullYear() + '-' + ('0' + (value.getMonth() + 1)).slice(-2) + '-' + ('0' + value.getDate()).slice(-2)
}
const dateLabel = (date: string) => date.slice(0, 4) + '年' + Number(date.slice(5, 7)) + '月' + Number(date.slice(8, 10)) + '日'
const messageOf = (error: unknown) => error instanceof Error ? error.message : '操作未成功，请重试'

export default function CustomScheduleCard({ date, onSheetChange }: Props) {
  const today = validAgendaDate(date) ? date : localDate()
  const [selectedDate, setSelectedDate] = useState(today)
  const previousToday = useRef(today)
  const [items, setItems] = useState<AgendaItem[]>([])
  const [loadError, setLoadError] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [managerOpen, setManagerOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [upcomingOnly, setUpcomingOnly] = useState(true)
  const [editingId, setEditingId] = useState<string | undefined>(undefined)
  const [draft, setDraft] = useState<AgendaDraft>(() => blankDraft(today))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)
  const editorActive = useRef(false)
  const mounted = useRef(true)
  const sheetCallback = useRef(onSheetChange)
  sheetCallback.current = onSheetChange
  const reload = () => {
    try { setItems(store.read()); setLoadError('') }
    catch (failure) { setLoadError(messageOf(failure)) }
  }
  useEffect(reload, [])
  useDidShow(reload)
  useEffect(() => {
    if (selectedDate === previousToday.current) setSelectedDate(today)
    previousToday.current = today
  }, [today, selectedDate])
  useEffect(() => {
    if (onSheetChange) onSheetChange(editorOpen || managerOpen || pickerOpen)
  }, [editorOpen, managerOpen, pickerOpen, onSheetChange])
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; if (sheetCallback.current) sheetCallback.current(false) }
  }, [])

  const openNew = () => {
    if (busy.current) return
    setManagerOpen(false); setEditingId(undefined); setDraft(blankDraft(selectedDate)); setError('')
    editorActive.current = true; setEditorOpen(true)
  }
  const openEdit = (item: AgendaItem) => {
    if (busy.current) return
    setManagerOpen(false); setSelectedDate(item.date); setEditingId(item.id); setDraft({ ...item }); setError('')
    editorActive.current = true; setEditorOpen(true)
  }
  const closeEditor = () => {
    if (busy.current) return
    editorActive.current = false; setEditorOpen(false); setError('')
  }
  const save = () => {
    if (busy.current || !editorActive.current) return
    busy.current = true; setSaving(true); setError('')
    try {
      const saved = store.save(draft, editingId)
      setItems(saved.items); setSelectedDate(saved.entry.date); setLoadError('')
      editorActive.current = false; setEditorOpen(false)
      Taro.showToast({ title: editingId ? '日程已更新' : '日程已保存', icon: 'none' })
    } catch (failure) { setError(messageOf(failure)) }
    finally { busy.current = false; setSaving(false) }
  }
  const remove = async () => {
    if (!editingId || busy.current || !editorActive.current) return
    busy.current = true; setSaving(true); setError('')
    try {
      const confirmed = await Taro.showModal({ title: '删除日程', content: '确定删除「' + draft.title + '」吗？', confirmText: '删除', cancelText: '取消' })
      if (!mounted.current || !confirmed.confirm) return
      const next = store.remove(editingId)
      setItems(next); setLoadError(''); editorActive.current = false; setEditorOpen(false)
      Taro.showToast({ title: '日程已删除', icon: 'none' })
    } catch (failure) { if (mounted.current) setError(messageOf(failure)) }
    finally { busy.current = false; if (mounted.current) setSaving(false) }
  }
  const dayItems = items.filter(item => item.date === selectedDate)
  const managedItems = upcomingOnly ? items.filter(item => item.date >= today) : items
  const dayRange = agendaPickerRange(selectedDate)
  const editRange = agendaPickerRange(draft.date)
  const changeDraft = (patch: Partial<AgendaDraft>) => { setDraft(value => ({ ...value, ...patch })); setError('') }

  return <>
    <View className='card agenda-card'>
      <View className='agenda-heading'><Text className='card-title'>重要日程</Text><View className='agenda-add' ariaRole='button' onClick={openNew}>＋ 添加</View></View>
      <View className='agenda-date-bar'>
        <Picker className='agenda-day-picker' mode='date' start={dayRange.start} end={dayRange.end} value={selectedDate}
          onClick={() => setPickerOpen(true)} onCancel={() => setPickerOpen(false)}
          onChange={event => { if (validAgendaDate(event.detail.value)) setSelectedDate(event.detail.value); setPickerOpen(false) }}>
          <View className='agenda-date-label'><Text>{dateLabel(selectedDate)}</Text><Text className='agenda-date-caption'>{selectedDate === today ? '今天 · 选择日期' : '选择日期'}</Text></View>
        </Picker>
        {selectedDate !== today ? <View className='agenda-today' onClick={() => setSelectedDate(today)}>回到今天</View> : <Text className='agenda-count'>{dayItems.length} 项</Text>}
      </View>
      {loadError ? <View className='agenda-load-error'><Text>{loadError}</Text><View className='agenda-retry' onClick={reload}>重试读取</View></View> : null}
      {dayItems.length ? dayItems.map(item => <View key={item.id} className={'agenda-entry agenda-entry-' + item.kind} ariaRole='button' onClick={() => openEdit(item)}>
        <View className='agenda-time'><Text>{item.time || '全天'}</Text><Text className='agenda-kind'>{item.kind === 'exam' ? '考试' : '事项'}</Text></View>
        <View className='agenda-entry-copy'><Text className='agenda-entry-title'>{item.title}</Text>{item.location ? <Text className='agenda-entry-location'>{item.location}</Text> : null}{item.note ? <Text className='agenda-entry-note'>{item.note}</Text> : null}</View>
        <Text className='agenda-edit-hint'>编辑</Text>
      </View>) : !loadError ? <View className='agenda-empty' onClick={openNew}><Text className='agenda-empty-title'>{selectedDate === today ? '今天还没有重要日程' : '这一天还没有日程'}</Text><Text className='agenda-empty-copy'>记下重要事项或考试，把准备时间留出来。</Text></View> : null}
      <View className='agenda-footer'><Text>保存在本机，可随时编辑</Text><View className='agenda-manage' onClick={() => { setUpcomingOnly(true); setManagerOpen(true) }}>管理日程{items.length ? ' · ' + items.length : ''}</View></View>
    </View>

    <Sheet show={managerOpen} title='管理重要日程' onClose={() => setManagerOpen(false)}>
      <View className='agenda-manager'>
        <View className='agenda-manager-tabs'><View className={'agenda-manager-tab' + (upcomingOnly ? ' selected' : '')} onClick={() => setUpcomingOnly(true)}>今天及以后</View><View className={'agenda-manager-tab' + (!upcomingOnly ? ' selected' : '')} onClick={() => setUpcomingOnly(false)}>全部日程</View></View>
        {loadError ? <View className='agenda-manager-error'><Text>{loadError}</Text><View className='agenda-manager-retry' onClick={reload}>重试读取</View></View> : null}
        {managedItems.length ? managedItems.map((item, index) => <View key={item.id}>
          {index === 0 || managedItems[index - 1].date !== item.date ? <Text className='agenda-group-date'>{dateLabel(item.date)}{item.date === today ? ' · 今天' : ''}</Text> : null}
          <View className='agenda-managed-entry' onClick={() => openEdit(item)}><View className='agenda-managed-copy'><Text className='agenda-entry-title'>{item.title}</Text><Text className='agenda-entry-location'>{item.time || '全天'} · {item.kind === 'exam' ? '考试' : '事项'}{item.location ? ' · ' + item.location : ''}</Text></View><Text className='agenda-edit-hint'>编辑</Text></View>
        </View>) : !loadError ? <View className='agenda-empty'><Text className='agenda-empty-title'>{upcomingOnly ? '今天及以后暂无日程' : '还没有保存的日程'}</Text><Text className='agenda-empty-copy'>{upcomingOnly && items.length ? '可切换「全部日程」查看过去记录。' : '选择日期，添加一项重要事项或考试。'}</Text></View> : null}
        <View className='agenda-manager-add' onClick={openNew}>＋ 添加日程</View>
      </View>
    </Sheet>

    <Sheet show={editorOpen} title={editingId ? '编辑日程' : '添加重要日程'} onClose={closeEditor}
      footer={<><View className='btn ghost agenda-cancel' onClick={closeEditor}>取消</View><View className={'btn primary agenda-save' + (saving ? ' disabled' : '')} onClick={save}>{saving ? '保存中…' : '保存日程'}</View></>}>
      <View className='agenda-editor'>
        <Text className='agenda-field-label'>类型</Text><View className='agenda-kind-options'>
          <View className={'agenda-kind-option agenda-kind-event' + (draft.kind === 'event' ? ' selected' : '')} onClick={() => changeDraft({ kind: 'event' })}>重要事项</View>
          <View className={'agenda-kind-option agenda-kind-exam' + (draft.kind === 'exam' ? ' selected' : '')} onClick={() => changeDraft({ kind: 'exam' })}>考试</View>
        </View>
        <Text className='agenda-field-label'>标题 · 必填</Text><Input className='agenda-input agenda-title-input' value={draft.title} maxlength={60} placeholder={draft.kind === 'exam' ? '例如：机器学习期末考试' : '例如：课题组汇报'} onInput={event => changeDraft({ title: event.detail.value })} />
        <Text className='agenda-field-label'>日期 · 必填</Text><Picker className='agenda-date-picker' mode='date' value={draft.date} start={editRange.start} end={editRange.end} onChange={event => changeDraft({ date: event.detail.value })}><View className='agenda-picker-value'>{dateLabel(draft.date)}<Text>更改</Text></View></Picker>
        <Text className='agenda-field-label'>时间 · 选填</Text><View className='agenda-time-options'><View className={'agenda-all-day' + (!draft.time ? ' selected' : '')} onClick={() => changeDraft({ time: '' })}>全天</View><Picker className='agenda-time-picker' mode='time' value={draft.time || '09:00'} onChange={event => changeDraft({ time: event.detail.value })}><View className={'agenda-time-value' + (draft.time ? ' selected' : '')}>{draft.time || '选择时间'}</View></Picker></View>
        <Text className='agenda-field-label'>地点 · 选填</Text><Input className='agenda-input agenda-location-input' value={draft.location} maxlength={120} placeholder='教室、会议室或线上链接' onInput={event => changeDraft({ location: event.detail.value })} />
        <Text className='agenda-field-label'>备注 · 选填</Text><Textarea className='agenda-input agenda-note-input' value={draft.note} maxlength={500} placeholder='记录需要准备的材料、考试范围等' onInput={event => changeDraft({ note: event.detail.value })} />
        {error ? <Text className='agenda-editor-error'>{error}</Text> : null}
        {editingId ? <View className='agenda-delete' onClick={remove}>删除这条日程</View> : null}
      </View>
    </Sheet>
  </>
}
