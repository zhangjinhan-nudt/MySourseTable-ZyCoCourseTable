import test from 'node:test'
import assert from 'node:assert/strict'
import { convertWakeupIcs, decodeIcsText, parseWakeupIcs, renderImportedTypescript, summarizeWeeks } from './import-wakeup-ics.mjs'

// All names, rooms, identifiers and dates below are fictional test inputs.
const options = { semesterStart: '2030-04-01', semesterName: '虚构学期', importId: 'fictional-ics', semesterId: 'fictional-term', firstCourseId: 3001 }
const event = ({ uid, name, start, end, until, teacher, room, periods }) => [
  'BEGIN:VEVENT', 'DTSTAMP:20300101T000000Z', 'UID:' + uid, 'SUMMARY:' + name,
  'DTSTART;TZID=Asia/Shanghai:' + start, 'DTEND;TZID=Asia/Shanghai:' + end,
  'RRULE:FREQ=WEEKLY;INTERVAL=1;UNTIL=' + until,
  'LOCATION:' + room + ' ' + teacher, 'DESCRIPTION:第' + periods + '节\\n' + room + '\\n' + teacher,
  'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT10M', 'DESCRIPTION:示例提醒', 'END:VALARM', 'END:VEVENT'
].join('\r\n')
const source = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fictional test//EN',
  event({ uid: 'alpha-first', name: '虚构课程 Alpha', start: '20300401T081500', end: '20300401T095000', until: '20300414T160000Z', teacher: '示例甲', room: '虚构 A 室', periods: '1-2' }),
  event({ uid: 'alpha-second', name: '虚构课程 Alpha', start: '20300415T081500', end: '20300415T095000', until: '20300428T160000Z', teacher: '示例乙', room: '虚构 B 室', periods: '1-2' }),
  event({ uid: 'beta', name: '虚构课程 Beta', start: '20300403T141500', end: '20300403T155000', until: '20300430T160000Z', teacher: '示例丙', room: '虚构 C 室', periods: '5-6' }),
  'END:VCALENDAR'].join('\r\n')
const data = convertWakeupIcs(source, options)

test('configurable importer preserves synthetic stages and exact occurrence dates', () => {
  assert.equal(data.courses.length, 2)
  assert.equal(data.courses.flatMap(course => course.slots).length, 3)
  assert.equal(data.courses.flatMap(course => course.slots).flatMap(slot => slot.dates).length, 8)
  assert.equal(data.semester.startDate, options.semesterStart)
  assert.equal(data.semester.name, options.semesterName)
  assert.equal(data.semester.totalWeeks, 4)
  const alpha = data.courses.find(course => course.name === '虚构课程 Alpha')
  assert.deepEqual(alpha.slots.map(slot => [slot.teacher, slot.room, slot.dates]), [
    ['示例甲', '虚构 A 室', ['2030-04-01', '2030-04-08']],
    ['示例乙', '虚构 B 室', ['2030-04-15', '2030-04-22']]
  ])
  assert.equal(summarizeWeeks(['2030-04-01', '2030-04-15', '2030-04-22'], options.semesterStart), '第1、3–4周')
  assert.equal(data.semester.periodTimes[0].start, '08:15')
  assert.equal(data.semester.periodTimes[0].end, '')
  assert.equal(data.semester.periodTimes[1].end, '09:50')
  assert.equal(data.semester.periodTimes[2].start, '')
})

test('UTC midnight UNTIL never adds the following morning lesson', () => {
  const events = parseWakeupIcs(source)
  assert.deepEqual(events.map(item => item.slot.dates.length), [2, 2, 4])
  assert.equal(events[0].slot.dates.includes('2030-04-15'), false)
  assert.equal(events[2].slot.dates.includes('2030-05-01'), false)
})

test('identity is configurable while unknown credits stay pending', () => {
  assert.equal(data.id, options.importId)
  assert.deepEqual(data.courses.map(item => item.id), [3001, 3002])
  for (const item of data.courses) {
    assert.equal(item.importedFrom, options.importId)
    assert.equal(item.importKey, options.importId + ':' + encodeURIComponent(item.name))
    assert.equal(item.semesterId, options.semesterId)
    assert.equal(item.credit, 0)
    assert.equal(item.creditPending, true)
    assert.equal(item.category, '未分类')
  }
  const renamed = convertWakeupIcs(source.replaceAll('虚构课程 Alpha', '任意新课程'), options)
  assert.ok(renamed.courses.some(item => item.name === '任意新课程'))
})

test('required configuration has no personal defaults and validates the teaching-week start', () => {
  assert.throws(() => convertWakeupIcs(source), /导入配置/)
  for (const invalid of [{}, { ...options, semesterStart: '2030-04-02' }, { ...options, semesterStart: '2030-02-30' }, { ...options, firstCourseId: -1 }]) {
    assert.throws(() => convertWakeupIcs(source, invalid), /配置|semesterStart|firstCourseId/)
  }
  assert.throws(() => convertWakeupIcs(source, { ...options, semesterStart: '2030-04-08' }), /早于/)
})

test('alarm descriptions, folded text and escaped values preserve event metadata', () => {
  assert.deepEqual(parseWakeupIcs(source.replaceAll('DESCRIPTION:示例提醒', 'DESCRIPTION:不同提醒')), parseWakeupIcs(source))
  assert.deepEqual(parseWakeupIcs(source.replace('SUMMARY:虚构课程 Alpha', 'SUMMARY:虚构课程\r\n  Alpha')), parseWakeupIcs(source))
  const escaped = source.replaceAll('示例甲', '示例\\,甲\\;组\\\\一')
  assert.equal(parseWakeupIcs(escaped)[0].slot.teacher, '示例,甲;组\\一')
  assert.equal(decodeIcsText('甲\\n乙\\N丙\\,丁\\;戊\\\\己'), '甲\n乙\n丙,丁;戊\\己')
  assert.throws(() => decodeIcsText('甲\\x'), /转义/)
})

test('unsupported recurrence, exceptions, timezone and duplicate identities fail explicitly', () => {
  for (const replacement of ['FREQ=DAILY', 'FREQ=WEEKLY;COUNT=2', 'FREQ=WEEKLY;BYDAY=MO', 'FREQ=WEEKLY;INTERVAL=2']) {
    assert.throws(() => parseWakeupIcs(source.replace('FREQ=WEEKLY', replacement)), /仅支持|RRULE/)
  }
  for (const property of ['EXDATE;TZID=Asia/Shanghai:20300408T081500', 'RDATE;TZID=Asia/Shanghai:20300409T081500', 'RECURRENCE-ID;TZID=Asia/Shanghai:20300408T081500']) {
    assert.throws(() => parseWakeupIcs(source.replace('END:VEVENT', property + '\r\nEND:VEVENT')), /不支持的 VEVENT 属性/)
  }
  assert.throws(() => parseWakeupIcs(source.replace('DTSTART;TZID=Asia/Shanghai:', 'DTSTART;TZID=Asia/Tokyo:')), /TZID/)
  const first = source.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/)[0]
  assert.throws(() => parseWakeupIcs(source.replace('END:VCALENDAR', first + '\r\nEND:VCALENDAR')), /重复的 VEVENT UID/)
})

test('malformed dates and incomplete events fail instead of silently losing lessons', () => {
  assert.throws(() => parseWakeupIcs(source.replace('20300401T081500', '20300230T081500')), /无效的日期/)
  assert.throws(() => parseWakeupIcs(source.replace('20300401T095000', '20300401T071500')), /时长为正/)
  assert.throws(() => parseWakeupIcs(source.replace('UNTIL=20300414T160000Z', 'UNTIL=20300414T160000')), /UTC 时间/)
  assert.throws(() => parseWakeupIcs(source.replace(/DESCRIPTION:第1[^\r\n]*\r?\n/, '')), /缺少 DESCRIPTION/)
  assert.throws(() => parseWakeupIcs(source.replace('END:VALARM', 'END:VEVENT')), /未正确闭合/)
})

test('generated local module exports the common bundle contract without input file paths', () => {
  const generated = renderImportedTypescript(data)
  assert.ok(generated.includes('export const TIMETABLE ='))
  assert.ok(generated.includes(JSON.stringify(options.importId)))
  assert.equal(generated.includes('Doc/imports'), false)
  assert.equal(generated.includes('?.'), false)
  assert.equal(generated.includes('??'), false)
})
