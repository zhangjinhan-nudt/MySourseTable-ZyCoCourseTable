// Offline importer for the supported WakeUp ICS subset; all semester identity is supplied by the caller.
// node app/scripts/import-wakeup-ics.mjs source.ics options.json [output.ts]
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DAY_MS = 86400000
const WEEK_MS = 7 * DAY_MS
const SHANGHAI_OFFSET_MS = 8 * 3600000
const EVENT_PROPERTIES = new Set(['DTSTAMP', 'UID', 'SUMMARY', 'DTSTART', 'DTEND', 'RRULE', 'LOCATION', 'DESCRIPTION'])
const COMPONENT_PROPERTIES = {
  VCALENDAR: new Set(['VERSION', 'PRODID']),
  VTIMEZONE: new Set(['TZID', 'LAST-MODIFIED', 'TZURL', 'X-LIC-LOCATION']),
  STANDARD: new Set(['TZNAME', 'TZOFFSETFROM', 'TZOFFSETTO', 'DTSTART']),
  VALARM: new Set(['ACTION', 'TRIGGER', 'DESCRIPTION']),
  VEVENT: EVENT_PROPERTIES
}

function requireValue(condition, message) {
  if (!condition) throw new Error(message)
}

export function decodeIcsText(value) {
  let result = ''
  for (let i = 0; i < value.length; i++) {
    if (value[i] !== '\\') { result += value[i]; continue }
    const escaped = value[++i]
    requireValue(['n', 'N', '\\', ',', ';'].includes(escaped), '不支持的 ICS 文本转义')
    result += escaped === 'n' || escaped === 'N' ? '\n' : escaped
  }
  return result
}

function parseDateTime(value, utc) {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(value)
  requireValue(match && Boolean(match[7]) === utc, '时间必须为完整上海本地时间，或带 Z 的 UTC 时间：' + value)
  const parts = match.slice(1, 7).map(Number)
  const [year, month, day, hour, minute, second] = parts
  const wall = Date.UTC(year, month - 1, day, hour, minute, second)
  const normalized = new Date(wall)
  requireValue(year >= 2000 && normalized.getUTCFullYear() === year && normalized.getUTCMonth() === month - 1 && normalized.getUTCDate() === day && normalized.getUTCHours() === hour && normalized.getUTCMinutes() === minute && normalized.getUTCSeconds() === second, '无效的日期或时间：' + value)
  return wall - (utc ? 0 : SHANGHAI_OFFSET_MS)
}

function shanghaiIso(timestamp) {
  return new Date(timestamp + SHANGHAI_OFFSET_MS).toISOString()
}

function parseEvent(properties) {
  for (const key of EVENT_PROPERTIES) requireValue(properties.has(key), 'VEVENT 缺少 ' + key)
  const value = key => properties.get(key).value
  for (const key of ['DTSTART', 'DTEND']) {
    requireValue(properties.get(key).parameters === 'TZID=Asia/Shanghai', key + ' 仅支持 TZID=Asia/Shanghai')
  }
  for (const [key, property] of properties) {
    if (key !== 'DTSTART' && key !== 'DTEND') requireValue(!property.parameters, '不支持的属性参数：' + key)
  }
  const start = parseDateTime(value('DTSTART'), false)
  const end = parseDateTime(value('DTEND'), false)
  requireValue(end > start && shanghaiIso(start).slice(0, 10) === shanghaiIso(end).slice(0, 10), '仅支持当天结束且时长为正的课程')
  requireValue(start % 60000 === 0 && end % 60000 === 0, '课程时间必须精确到分钟')
  const rule = new Map()
  for (const part of value('RRULE').split(';')) {
    const pair = part.split('=')
    requireValue(pair.length === 2 && ['FREQ', 'INTERVAL', 'UNTIL'].includes(pair[0]) && !rule.has(pair[0]), '不支持或重复的 RRULE 字段：' + part)
    rule.set(pair[0], pair[1])
  }
  requireValue(rule.size === 3 && rule.get('FREQ') === 'WEEKLY' && rule.get('INTERVAL') === '1', '仅支持 FREQ=WEEKLY;INTERVAL=1;UNTIL=UTC时间')
  const until = parseDateTime(rule.get('UNTIL'), true)
  requireValue(until >= start, 'RRULE UNTIL 早于首次课程')
  const dates = []
  // Compare instants, not date strings: the export's UNTIL is local midnight.
  for (let occurrence = start; occurrence <= until; occurrence += WEEK_MS) {
    requireValue(dates.length < 520, '重复课程范围超过支持的 520 周')
    dates.push(shanghaiIso(occurrence).slice(0, 10))
  }
  const description = decodeIcsText(value('DESCRIPTION')).split('\n')
  requireValue(description.length === 3 && description[1].trim() && description[2].trim(), 'DESCRIPTION 必须依次包含节次、教室、教师')
  const period = /^第\s*(\d+)\s*-\s*(\d+)\s*节$/.exec(description[0])
  requireValue(period && Number(period[1]) >= 1 && Number(period[2]) <= 10 && Number(period[2]) >= Number(period[1]), '不支持的课程节次：' + description[0])
  const room = description[1].trim()
  const teacher = description[2].trim()
  requireValue(decodeIcsText(value('LOCATION')).trim() === room + ' ' + teacher, 'LOCATION 与 DESCRIPTION 的教室或教师不一致')
  const uid = decodeIcsText(value('UID')).trim()
  const name = decodeIcsText(value('SUMMARY')).trim()
  requireValue(uid && name, '课程 UID 和名称不能为空')
  return {
    uid, name, stamp: parseDateTime(value('DTSTAMP'), true),
    slot: {
      day: new Date(start + SHANGHAI_OFFSET_MS).getUTCDay() || 7,
      start: Number(period[1]), end: Number(period[2]), dates,
      startTime: shanghaiIso(start).slice(11, 16), endTime: shanghaiIso(end).slice(11, 16),
      teacher, room
    }
  }
}

export function parseWakeupIcs(source) {
  requireValue(typeof source === 'string', 'ICS 内容必须为文本')
  const lines = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  const stack = []
  const events = []
  const uids = new Set()
  let event = null
  let calendarCount = 0
  let version = ''
  for (const line of lines) {
    if (!line) continue
    const colon = line.indexOf(':')
    requireValue(colon > 0, '无效的 ICS 内容行')
    const head = line.slice(0, colon)
    const value = line.slice(colon + 1)
    const semicolon = head.indexOf(';')
    const key = semicolon < 0 ? head : head.slice(0, semicolon)
    const parameters = semicolon < 0 ? '' : head.slice(semicolon + 1)
    if (key === 'BEGIN') {
      const parent = stack.at(-1)
      const allowed = value === 'VCALENDAR' ? !parent && calendarCount === 0
        : value === 'VEVENT' || value === 'VTIMEZONE' ? parent === 'VCALENDAR'
          : value === 'VALARM' ? parent === 'VEVENT' : value === 'STANDARD' && parent === 'VTIMEZONE'
      requireValue(!parameters && allowed, '不支持的 ICS 组件或层级：' + value)
      stack.push(value)
      if (value === 'VCALENDAR') calendarCount++
      if (value === 'VEVENT') event = new Map()
      continue
    }
    if (key === 'END') {
      requireValue(!parameters && stack.at(-1) === value, 'ICS 组件未正确闭合：' + value)
      if (value === 'VEVENT') {
        const parsed = parseEvent(event)
        requireValue(!uids.has(parsed.uid), '重复的 VEVENT UID')
        uids.add(parsed.uid)
        events.push(parsed)
        event = null
      }
      stack.pop()
      continue
    }
    const parent = stack.at(-1)
    requireValue(parent, 'ICS 属性位于日历之外')
    requireValue(COMPONENT_PROPERTIES[parent].has(key), '不支持的 ' + parent + ' 属性：' + key)
    if (parent === 'VCALENDAR' && key === 'VERSION') version = value
    if (parent === 'VTIMEZONE' && key === 'TZID') requireValue(value === 'Asia/Shanghai', '仅支持上海时区')
    if (parent === 'STANDARD' && (key === 'TZOFFSETFROM' || key === 'TZOFFSETTO')) requireValue(value === '+0800', '仅支持 UTC+08:00 的上海标准时间')
    // In particular, never replace the event DESCRIPTION with VALARM's text.
    if (parent !== 'VEVENT') continue
    requireValue(!event.has(key), '重复的 VEVENT 属性：' + key)
    event.set(key, { value, parameters })
  }
  requireValue(stack.length === 0 && calendarCount === 1 && version === '2.0' && events.length, 'ICS 日历不完整或没有课程')
  return events
}

function weekOf(date, semesterStart) {
  const days = (Date.parse(date + 'T00:00:00Z') - Date.parse(semesterStart + 'T00:00:00Z')) / DAY_MS
  requireValue(days >= 0, '课程早于已确认的学期开学日')
  return Math.floor(days / 7) + 1
}

export function summarizeWeeks(dates, semesterStart) {
  const weeks = [...new Set(dates.map(date => weekOf(date, semesterStart)))].sort((a, b) => a - b)
  const ranges = []
  for (let i = 0; i < weeks.length; i++) {
    const start = weeks[i]
    let end = start
    while (weeks[i + 1] === end + 1) end = weeks[++i]
    ranges.push(start === end ? String(start) : start + '–' + end)
  }
  return '第' + ranges.join('、') + '周'
}

function normalizeOptions(options) {
  requireValue(options && typeof options === 'object', '必须提供学期导入配置')
  for (const key of ['semesterStart', 'semesterName', 'importId']) requireValue(typeof options[key] === 'string' && options[key].trim(), '导入配置缺少 ' + key)
  const semesterStart = options.semesterStart.trim()
  requireValue(/^\d{4}-\d{2}-\d{2}$/.test(semesterStart), 'semesterStart 必须为 YYYY-MM-DD')
  const start = new Date(semesterStart + 'T00:00:00Z')
  requireValue(!Number.isNaN(start.getTime()) && start.toISOString().slice(0, 10) === semesterStart && start.getUTCDay() === 1, 'semesterStart 必须为有效的教学第一周周一日期')
  const firstCourseId = options.firstCourseId === undefined ? 100001 : options.firstCourseId
  requireValue(Number.isSafeInteger(firstCourseId) && firstCourseId >= 1 && firstCourseId < Number.MAX_SAFE_INTEGER - 10000, 'firstCourseId 必须为安全的正整数')
  const semesterId = options.semesterId === undefined ? options.importId : options.semesterId
  requireValue(typeof semesterId === 'string' && semesterId.trim(), 'semesterId 不能为空')
  return { semesterStart, semesterName: options.semesterName.trim(), importId: options.importId.trim(), semesterId: semesterId.trim(), firstCourseId }
}

export function convertWakeupIcs(source, options) {
  const config = normalizeOptions(options)
  const events = parseWakeupIcs(source)
  const groups = new Map()
  const periodTimes = Array.from({ length: 10 }, () => ({ start: '', end: '' }))
  let totalWeeks = 1
  for (const event of events) {
    if (!groups.has(event.name)) groups.set(event.name, [])
    groups.get(event.name).push(event.slot)
    totalWeeks = Math.max(totalWeeks, ...event.slot.dates.map(date => weekOf(date, config.semesterStart)))
    for (const [period, boundary, time] of [[event.slot.start, 'start', event.slot.startTime], [event.slot.end, 'end', event.slot.endTime]]) {
      const existing = periodTimes[period - 1][boundary]
      requireValue(!existing || existing === time, '同一节次出现不同时间边界，需要人工核对')
      periodTimes[period - 1][boundary] = time
    }
  }
  const courses = [...groups.keys()].sort().flatMap((name, index) => {
    const slots = groups.get(name)
    const chronological = [...slots].sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || a.startTime.localeCompare(b.startTime))
    const first = chronological[0]
    return [{
      id: config.firstCourseId + index, semesterId: config.semesterId, name,
      teacher: [...new Set(chronological.map(slot => slot.teacher))].join('、'),
      room: [...new Set(chronological.map(slot => slot.room))].join('、'),
      credit: 0, creditPending: true, category: '未分类', sub: '',
      day: first.day, start: first.start, end: first.end, parity: 'all',
      weeksText: summarizeWeeks(slots.flatMap(slot => slot.dates), config.semesterStart), note: '', colorIdx: index,
      importedFrom: config.importId, importKey: config.importId + ':' + encodeURIComponent(name), slots
    }]
  })
  return {
    id: config.importId,
    semester: {
      id: config.semesterId, name: config.semesterName, startDate: config.semesterStart,
      totalWeeks, periodsPerDay: 10, periodTimes, weekStart: 1, holidays: [],
      createdAt: new Date(Math.min(...events.map(event => event.stamp))).toISOString()
    },
    courses
  }
}

export function renderImportedTypescript(data) {
  return '// Generated locally from an ICS file. Keep personal data out of public commits.\n'
    + '// Only observed period boundaries are populated; exact lesson times live on each slot.\n'
    + "import type { Course, Semester } from '../constants'\n\n"
    + 'export const IMPORT_ID = ' + JSON.stringify(data.id) + '\n\n'
    + 'export const IMPORTED_SEMESTER: Semester = ' + JSON.stringify(data.semester, null, 2) + '\n\n'
    + 'export const IMPORTED_COURSES: Course[] = ' + JSON.stringify(data.courses, null, 2) + '\n\n'
    + 'export const TIMETABLE = { id: IMPORT_ID, semester: IMPORTED_SEMESTER, courses: IMPORTED_COURSES }\n'
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    requireValue(process.argv.length >= 4 && process.argv.length <= 5, '用法：node app/scripts/import-wakeup-ics.mjs source.ics options.json [output.ts]')
    const source = resolve(process.argv[2])
    const optionsPath = resolve(process.argv[3])
    const output = resolve(process.argv[4] || fileURLToPath(new URL('../src/data/timetable.local.ts', import.meta.url)))
    const equalPath = (a, b) => process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
    requireValue(!equalPath(source, output) && !equalPath(optionsPath, output), '输出文件不能覆盖源 ICS 或配置')
    const data = convertWakeupIcs(await readFile(source, 'utf8'), JSON.parse(await readFile(optionsPath, 'utf8')))
    await mkdir(dirname(output), { recursive: true })
    await writeFile(output, renderImportedTypescript(data), 'utf8')
    const slots = data.courses.flatMap(course => course.slots)
    console.log(`已离线转换 ${data.courses.length} 门课程、${slots.length} 个时段、${slots.reduce((sum, slot) => sum + slot.dates.length, 0)} 次上课，共 ${data.semester.totalWeeks} 周。`)
  } catch (error) {
    console.error('导入失败：' + error.message)
    process.exitCode = 1
  }
}
