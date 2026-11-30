export const AGENDA_STORAGE_KEY = 'mct:agenda:v1'
export type AgendaKind = 'event' | 'exam'
export interface AgendaDraft {
  kind: AgendaKind
  title: string
  date: string
  time: string
  location: string
  note: string
}
export interface AgendaItem extends AgendaDraft {
  id: string
  createdAt: number
  updatedAt: number
}
export interface AgendaStorage {
  read: (key: string) => unknown
  write: (key: string, value: { version: number; items: AgendaItem[] }) => void
}

export function validAgendaDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const year = Number(value.slice(0, 4)), month = Number(value.slice(5, 7)), day = Number(value.slice(8, 10))
  if (year < 1 || month < 1 || month > 12 || day < 1) return false
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return day <= days[month - 1]
}

/** 原生/H5 Picker 只展开邻近年份；随选定年份继续扩展，不把数据限制在当前学期。 */
export function agendaPickerRange(date: string): { start: string; end: string } {
  const year = validAgendaDate(date) ? Number(date.slice(0, 4)) : new Date().getFullYear()
  const padYear = (value: number) => ('0000' + value).slice(-4)
  return { start: padYear(Math.max(1, year - 30)) + '-01-01', end: padYear(Math.min(9999, year + 80)) + '-12-31' }
}

const clean = (value: unknown) => typeof value === 'string' ? value.trim() : ''
export function validateAgendaDraft(input: AgendaDraft): AgendaDraft {
  if (!input || (input.kind !== 'event' && input.kind !== 'exam')) throw new Error('请选择事项或考试')
  if ([input.title, input.date, input.time, input.location, input.note].some(value => typeof value !== 'string')) throw new Error('日程内容格式不正确，请重新填写')
  const title = clean(input.title).replace(/\s+/g, ' ')
  const date = clean(input.date), time = clean(input.time), location = clean(input.location), note = clean(input.note)
  if (!title || /^[\s\u200B-\u200D\uFEFF]*$/.test(title)) throw new Error('请填写日程标题')
  if (title.length > 60) throw new Error('标题最多填写 60 字')
  if (!validAgendaDate(date)) throw new Error('请选择有效日期')
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('请选择有效时间，或设为全天')
  if (location.length > 120) throw new Error('地点最多填写 120 字')
  if (note.length > 500) throw new Error('备注最多填写 500 字')
  return { kind: input.kind, title, date, time, location, note }
}

export function sortAgenda(items: AgendaItem[]): AgendaItem[] {
  return items.slice().sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.createdAt - b.createdAt || a.id.localeCompare(b.id))
}

function decodeAgenda(value: unknown): AgendaItem[] {
  if (value === '' || value === undefined || value === null) return []
  const record = value as { version?: number; items?: unknown[] }
  if (!record || record.version !== 1 || !Array.isArray(record.items)) throw new Error('日程数据读取失败，原数据已保留，请重试')
  const seen = new Set<string>()
  return sortAgenda(record.items.map(raw => {
    const item = raw as AgendaItem
    if (!item || typeof item.id !== 'string' || !item.id || seen.has(item.id) || !Number.isFinite(item.createdAt) || !Number.isFinite(item.updatedAt)) {
      throw new Error('日程数据读取失败，原数据已保留，请重试')
    }
    seen.add(item.id)
    try { return { ...validateAgendaDraft(item), id: item.id, createdAt: item.createdAt, updatedAt: item.updatedAt } }
    catch (_) { throw new Error('日程数据读取失败，原数据已保留，请重试') }
  }))
}

/** 修改前重新读取；一笔写入成功后才返回新列表，失败时调用方保留旧列表和草稿。 */
export function createAgendaStore(storage: AgendaStorage, options: { now?: () => number; newId?: () => string } = {}) {
  const now = options.now || Date.now
  const newId = options.newId || (() => 'agenda_' + now().toString(36) + '_' + Math.random().toString(36).slice(2, 10))
  const read = (): AgendaItem[] => {
    try { return decodeAgenda(storage.read(AGENDA_STORAGE_KEY)) }
    catch (error) { throw new Error(error instanceof Error ? error.message : '无法读取本机日程，请重试') }
  }
  const write = (items: AgendaItem[]) => {
    try { storage.write(AGENDA_STORAGE_KEY, { version: 1, items }) }
    catch (_) { throw new Error('未能保存到本机，原日程和当前填写内容均已保留，请重试') }
  }
  return {
    read,
    save(draft: AgendaDraft, editingId?: string): { items: AgendaItem[]; entry: AgendaItem } {
      const valid = validateAgendaDraft(draft)
      const current = read()
      const existing = editingId ? current.find(item => item.id === editingId) : undefined
      if (editingId && !existing) throw new Error('这条日程已不存在，请关闭编辑后刷新列表')
      let id = existing ? existing.id : newId()
      for (let attempt = 0; !existing && current.some(item => item.id === id) && attempt < 5; attempt++) id = newId()
      if (!id || (!existing && current.some(item => item.id === id))) throw new Error('日程编号生成失败，请重试')
      const timestamp = now()
      const entry: AgendaItem = { ...valid, id, createdAt: existing ? existing.createdAt : timestamp, updatedAt: timestamp }
      const items = sortAgenda(existing ? current.map(item => item.id === editingId ? entry : item) : current.concat(entry))
      write(items)
      return { items, entry }
    },
    remove(id: string): AgendaItem[] {
      const current = read()
      const items = current.filter(item => item.id !== id)
      if (items.length !== current.length) write(items)
      return items
    }
  }
}
