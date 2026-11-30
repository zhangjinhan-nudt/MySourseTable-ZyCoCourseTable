// Explicit live smoke test: uses the configured local server and consumes API tokens.
const base = 'http://127.0.0.1:8787'
const profile = { date: '2026-11-30', courses: [{ name: '高级操作系统', start: '08:00', end: '09:40' }], enrollments: [{ name: '高级操作系统', category: '专业核心课', field: '', credit: 4 }, { name: '机器学习Ⅱ', category: '公共基础课', field: '人工智能', credit: 3 }, { name: '博弈论', category: '公共基础课', field: '数学', credit: 2 }], interests: [process.argv[2] || '智能体'] }
let job = await fetch(base + '/api/recommendations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(profile) }).then(r => r.json())
const end = Date.now() + 200000
let stage = ''
while (job.state === 'running' && Date.now() < end) {
  if (job.stage !== stage) { stage = job.stage; console.log(stage) }
  await new Promise(r => setTimeout(r, 2000))
  job = await fetch(base + '/api/recommendations/' + job.jobId).then(r => r.json())
}
if (job.state !== 'succeeded') throw new Error(job.error || 'Smoke test timed out')
console.log(JSON.stringify({ state: job.state, score: job.result.analysis.score, summary: job.result.analysis.summary, topics: job.result.topics, suggestions: job.result.analysis.suggestions, frontierSummary: job.result.frontierSummary, papers: job.result.papers.items.map(p => ({ id: p.id, title: p.title, date: p.date, url: p.url, reason: p.reason })), warnings: job.result.warnings }, null, 2))
