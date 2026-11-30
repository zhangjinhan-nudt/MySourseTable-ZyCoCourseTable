import test from 'node:test'
import assert from 'node:assert/strict'
import { React, renderer, runtime, hooks, api, AppProvider, Schedule } from './helpers/native-app.mjs'

const all = node => [node, ...Array.from(node.childNodes || []).flatMap(all)]
const hasClass = (node, name) => String(node.className).split(' ').includes(name)
const waitRender = () => new Promise(resolve => setTimeout(resolve, 25))
const report = {
  analysis: { score: 3, summary: '课程较轻，下午留有空档。', suggestions: ['阅读重点：关注智能体评估。', '方法比较：比较监督与反馈信号。'], generatedAt: '2026-11-30T01:00:00Z', source: 'DeepSeek' },
  topics: [], frontierSummary: '候选研究关注智能体评估 [P1]。', warnings: [],
  papers: { source: 'arXiv · DeepSeek', fetchedAt: '2026-11-30T01:00:00Z', items: Array.from({ length: 5 }, (_, i) => ({ id: 'P' + (i + 1), title: '论文 ' + (i + 1), abstract: '完整摘要', authors: 'Author', date: '2026-11-29', venue: 'arXiv', tag: '智能体', reason: '结合机器学习课程的评估方法。', url: 'https://arxiv.org/abs/2611.0000' + i })) }
}
test('schedule keeps classes first, advice read-only, one interest editor and all papers accessible', async () => {
  api.storage.clear(); api.setReport(report)
  const container = runtime.document.createElement('view')
  const root = renderer.createRoot(container)
  const find = name => all(container).find(node => hasClass(node, name))
  const tap = node => hooks.call('dispatchTaroEvent', runtime.createEvent({ type: 'tap', target: { id: node.id, dataset: {} }, currentTarget: { id: node.id, dataset: {} }, detail: {} }, node), node)
  try {
    renderer.flushSync(() => root.render(React.createElement(AppProvider, null, React.createElement(Schedule))))
    await waitRender()
    const inner = find('sched-inner')
    const cards = Array.from(inner.childNodes).filter(node => hasClass(node, 'card'))
    assert.ok(hasClass(cards[0], 'today-courses-card'))
    assert.ok(hasClass(cards[1], 'agenda-card'))
    assert.ok(hasClass(cards[2], 'weather-card'))
    assert.equal(find('research-task'), undefined)
    assert.equal(find('research-progress'), undefined)
    const advice = find('research-advice')
    assert.ok(advice.textContent.includes('阅读重点'))
    tap(advice); await waitRender()
    assert.equal(api.storage.has('research-completed:v1'), false)
    const papers = find('papers-card')
    assert.ok(papers.textContent.includes('论文推荐'))
    assert.equal(all(papers).filter(node => hasClass(node, 'service-action') && node.textContent === '编辑兴趣').length, 1)
    assert.equal(find('interest-add'), undefined)
    assert.equal(all(papers).filter(node => hasClass(node, 'paper-item')).length, 3)
    tap(find('paper-list-toggle')); await waitRender()
    assert.equal(all(papers).filter(node => hasClass(node, 'paper-item')).length, 5)
    tap(find('paper-list-toggle')); await waitRender()
    assert.equal(all(papers).filter(node => hasClass(node, 'paper-item')).length, 3)
  } finally { renderer.flushSync(() => root.unmount()); await waitRender() }
})
