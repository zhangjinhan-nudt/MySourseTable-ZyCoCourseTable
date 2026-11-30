import test from 'node:test'
import assert from 'node:assert/strict'
import { COMMENT_LIMITS, compactCommentary, validateAnalysis, normalizeSchedule, parsePapers } from './services.mjs'

test('reject malformed and out-of-range model responses', () => {
  for (const value of [{}, { score: 12, summary: 'x', suggestions: ['x'] }, { score: 2, summary: ' ', suggestions: [] }]) assert.throws(() => validateAnalysis(value))
  assert.equal(validateAnalysis({ score: 0, summary: '今日无课', suggestions: ['安排阅读'] }).score, 0)
})
test('send only course title and time to the model', () => {
  const value = normalizeSchedule({ date: '2026-11-30', courses: [{ name: '课程', start: '08:00', end: '09:40', teacher: 'private', room: 'private' }] })
  assert.deepEqual(Object.keys(value.courses[0]), ['name', 'start', 'end'])
  assert.throws(() => normalizeSchedule({ date: '2026-11-30', courses: [{ name: 'x', start: '10:00', end: '08:00' }] }))
})
test('parse one-entry Atom feed with entities and multiple authors', () => {
  const result = parsePapers('<feed><entry><id>http://arxiv.org/abs/1234.5678</id><title>A &amp; B</title><summary>Full\n abstract</summary><published>2026-11-30T00:00:00Z</published><author><name>A</name></author><author><name>B</name></author></entry></feed>', '智能体')
  assert.equal(result[0].title, 'A & B'); assert.equal(result[0].authors, 'A, B')
  assert.equal(result[0].url, 'https://arxiv.org/abs/1234.5678')
  assert.deepEqual(parsePapers('<feed/>', '智能体'), [])
})

import { normalizeProfile, validateTopics, buildPaperQuery, assembleReport, generateRecommendations } from './services.mjs'
const profile = normalizeProfile({ date: '2026-11-30', courses: [], enrollments: [{ name: '机器学习', category: '专业核心课', field: 'AI', credit: 3, teacher: 'private' }], interests: ['智能体'] })
const plan = { courses: [{ index: 0, domain: '机器学习', keywords: ['machine learning'] }], interests: [{ index: 0, keywords: ['LLM agents'] }] }
const paper = { id: 'P1', title: 'Real paper', abstract: 'Real abstract', url: 'https://arxiv.org/abs/2611.00001', date: '2026-11-20', authors: 'A', venue: 'arXiv', tag: '智能体' }
const report = { score: 3, summary: '无课安排', suggestions: ['阅读 [P1]', '整理实验', '预留休息'], frontierSummary: '候选研究 [P1]', paperRecommendations: [{ id: 'P1', reason: '与你的机器学习课程与智能体兴趣相关' }] }

test('profile validates interests/date and excludes private course details', () => {
  assert.deepEqual(Object.keys(profile.enrollments[0]), ['name', 'category', 'field', 'credit'])
  assert.throws(() => normalizeProfile({ ...profile, interests: ['x'.repeat(41)] }))
  assert.throws(() => normalizeProfile({ ...profile, date: '2026-02-30' }))
  assert.deepEqual(normalizeProfile({ ...profile, interests: ['智能体', ' 智能体 '] }).interests, ['智能体'])
})
test('editable interests survive model labels; distribution derives from enrolled courses', () => {
  const topics = validateTopics(plan, profile)
  assert.equal(topics[0].name, '智能体')
  assert.equal(topics[1].courseCount, 1)
  assert.throws(() => validateTopics({ ...plan, courses: [] }, profile))
  assert.throws(() => validateTopics({ ...plan, interests: [] }, profile))
  const query = buildPaperQuery(topics, profile.date).get('search_query')
  assert.match(query, /LLM agents/)
  assert.match(query, /submittedDate:\[202606030000 TO 202611302359\]/)
  assert.equal(buildPaperQuery([{ keywords: ['bad" OR all:*'] }], profile.date), null)
})
test('model cannot fabricate or rewrite papers; referenced sources remain available', () => {
  const result = assembleReport(report, profile, [], [paper], [])
  assert.equal(result.analysis.score, 0)
  assert.equal(result.papers.items[0].url, paper.url)
  assert.equal(result.papers.items[0].title, paper.title)
  assert.throws(() => assembleReport({ ...report, paperRecommendations: [{ id: 'P99', reason: 'fake' }] }, profile, [], [paper], []))
  assert.throws(() => assembleReport({ ...report, frontierSummary: 'fake [P99]' }, profile, [], [paper], []))
  assert.equal(assembleReport({ ...report, paperRecommendations: [] }, profile, [], [paper], []).papers.items[0].id, 'P1')
})
test('personalized flow passes today, course domains, interests and retrieved evidence to model', async () => {
  const calls = []; const stages = []; let searches = 0
  const result = await generateRecommendations(profile, s => stages.push(s), {
    model: async (_prompt, input) => { calls.push(input); return calls.length === 1 ? plan : report },
    retrieve: async () => { searches++; return [paper] }
  })
  assert.equal(searches, 2)
  assert.equal(calls.length, 2)
  assert.equal(calls[1].papers.length, 1)
  assert.equal(calls[1].interests[0], '智能体')
  assert.equal(calls[1].enrollments[0].name, '机器学习')
  assert.equal(result.papers.items.length, 1)
  assert.equal(stages.length, 3)
})
test('retrieval failure remains explicit and does not manufacture frontier papers', async () => {
  let n = 0
  const result = await generateRecommendations(profile, () => {}, {
    model: async () => ++n === 1 ? plan : { ...report, suggestions: ['整理问题', '准备实验', '休息'], frontierSummary: '未获取近期证据', paperRecommendations: [] },
    retrieve: async () => { throw new Error('offline') }
  })
  assert.equal(result.papers.items.length, 0)
  assert.equal(result.warnings.length, 3)
})

test('generated commentary is concise without changing original paper metadata or abstract', () => {
  const longReport = {
    ...report,
    summary: '今天课程负担较轻。' + '补充解释学习安排与背景信息。'.repeat(20),
    suggestions: [
      '**阅读重点**：结合机器学习课程，关注智能体评估方法 [P1]。' + '更多背景说明。'.repeat(20),
      '阅读重点：结合机器学习课程，关注智能体评估方法 [P1]。',
      '研究问题：比较不同反馈信号与课程中的监督目标。',
      '方法比较：关注评估结果与数据规模的关系。',
      '额外建议：这条超过三条限制。'
    ],
    frontierSummary: '候选论文关注智能体规划评估 [P1]。' + '更多相关领域和背景知识。'.repeat(20),
    paperRecommendations: [{ id: 'P1', reason: '与机器学习课程相关，重点看智能体评估 [P1]。' + '更多细节。'.repeat(20) }]
  }
  const result = assembleReport(longReport, profile, [], [paper], [])
  const length = value => Array.from(value).length
  assert.ok(length(result.analysis.summary) <= COMMENT_LIMITS.summary)
  assert.equal(result.analysis.suggestions.length, 3)
  for (const suggestion of result.analysis.suggestions) {
    assert.ok(length(suggestion) <= COMMENT_LIMITS.suggestion)
    assert.match(suggestion, /^[^：]+：[^：]+/)
    assert.doesNotMatch(suggestion, /\n|\*\*|额外建议/)
  }
  assert.ok(length(result.frontierSummary) <= COMMENT_LIMITS.frontier)
  assert.ok(length(result.papers.items[0].reason) <= COMMENT_LIMITS.reason)
  const { reason, ...originalPaper } = result.papers.items[0]
  assert.deepEqual(originalPaper, paper)
})

test('shortening reasons retains all eight selected papers and their full original abstracts', () => {
  const candidates = Array.from({ length: 8 }, (_, index) => ({ ...paper, id: 'P' + (index + 1), title: 'Paper ' + index, abstract: 'Original abstract '.repeat(300), url: 'https://arxiv.org/abs/2611.0000' + index }))
  const value = { ...report, paperRecommendations: candidates.map(p => ({ id: p.id, reason: '与机器学习课程相关，重点比较方法和评价依据'.repeat(10) + ' [' + p.id + ']。' })) }
  const result = assembleReport(value, profile, [], candidates, [])
  assert.equal(result.papers.items.length, 8)
  result.papers.items.forEach((item, index) => {
    const { reason, ...metadata } = item
    assert.deepEqual(metadata, candidates[index])
    assert.ok(Array.from(reason).length <= COMMENT_LIMITS.reason)
    assert.ok(reason.includes('[' + item.id + ']'))
  })
})

test('compaction prefers complete sentences and keeps sentence-final references attached', () => {
  assert.equal(compactCommentary('发现一。[P12] 发现二。[P2]', 10), '发现一。[P12]')
  assert.equal(compactCommentary('第一句。第二句。第三句。', 70), '第一句。 第二句。')
  assert.equal(compactCommentary('**结论**：值得关注。\n\n更多解释。', 70, 1), '结论：值得关注。')
})

test('long first sentences preserve whole citations and never split an English word', () => {
  assert.equal(compactCommentary('需要阅读 characterization 的理论依据及后续实验分析 [P12]', 20), '需要阅读… [P12]')
  const result = compactCommentary('研究方向'.repeat(30) + ' [P12] [P2]。', 30)
  assert.ok(Array.from(result).length <= 30)
  assert.match(result, /… \[P12\] \[P2\]$/)
  assert.equal(compactCommentary('x'.repeat(100), 20), '')
})

test('empty or insufficient distinct recommendations fail explicitly instead of inventing filler', () => {
  assert.throws(() => assembleReport({ ...report, suggestions: ['阅读：', '方向：'] }, profile, [], [paper], []))
  assert.throws(() => assembleReport({ ...report, suggestions: ['阅读：比较反馈信号', '方向：比较反馈信号'] }, profile, [], [paper], []))
  assert.throws(() => assembleReport({ ...report, frontierSummary: '[P1]' }, profile, [], [paper], []))
  assert.throws(() => assembleReport({ ...report, paperRecommendations: [null] }, profile, [], [paper], []))
  const result = assembleReport({ ...report, suggestions: ['阅读：比较评估方法 [P1]', '方向：关注反馈信号'] }, profile, [], [paper], [])
  assert.equal(result.analysis.suggestions.length, 2)
})

test('invalid references cannot hide in omitted text or become a partial citation', () => {
  for (const bad of ['[P99]', '[P1', '[p1]']) {
    assert.throws(() => assembleReport({ ...report, summary: '课程较轻。' + '其他解释。'.repeat(30) + bad }, profile, [], [paper], []), /论文引用校验/)
  }
  const paper2 = { ...paper, id: 'P2', url: 'https://arxiv.org/abs/2611.00002' }
  const result = assembleReport({ ...report, frontierSummary: '研究关注智能体 [P1]。' + '第二句解释。' + '后续说明 [P2]。', paperRecommendations: [] }, profile, [], [paper, paper2], [])
  assert.equal(result.papers.items.length, 1)
  assert.equal(result.papers.items[0].id, 'P1')
})
