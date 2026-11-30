// Inspect Git blobs rather than the working tree: ignored files must never reach the index or published history.
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const git = args => execFileSync('git', args, { cwd: root, maxBuffer: 64 * 1024 * 1024 })
const args = process.argv.slice(2)
if (args.length && (args.length !== 2 || args[0] !== '--history' || args[1].startsWith('-'))) {
  console.error('Usage: node scripts/check-public.mjs [--history COMMIT_OR_BRANCH]'); process.exit(2)
}
const prohibited = /(^|\/)(?:\.env(?:\..*)?|project(?:\.private)?\.config\.json|\.npmrc|id_rsa|id_ed25519|auth\.json|[^/]*(?:credentials|secrets)[^/]*\.json|credentials|secrets|\.private|\.local|\.miniapp|node_modules|dist|coverage|Doc|Prompts|example|prototype|\.trae-html-share-packages)(?:\/|$)|(?:\.local(?:\.[^/]*)?|\.(?:ics|xlsx?|csv|tsv|pem|key|p12|pfx|p8|jks|keystore|zip|7z|log|pid|bak))$|^app\/scripts\/private\/|^app\/src\/data\/autumn2026\.ts$/i
const detectors = [
  ['API key', /\bsk-[a-zA-Z0-9_-]{20,}\b/],
  ['WeChat developer AppID', /\bwx[a-f0-9]{16}\b/i],
  ['GitHub token', /\b(?:gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[a-zA-Z0-9_]{30,})\b/],
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/],
  ['hardcoded credential', { test: content => [...content.matchAll(/(?:APP_SECRET|API_KEY|access_token|client_secret|password)["']?\s*[:=]\s*["']([^"'\s]{16,})["']/gi)].some(match => !/^(?:test|example|demo|placeholder|replace|your|<)/i.test(match[1])) }],
  ['personal machine path', /[A-Z]:[\\/]Users[\\/][^\\/\s<>]+|wxid_[a-zA-Z0-9]+/]
]
// Local values are used only for exact matching. Reports never print their contents.
try {
  const env = readFileSync(resolve(root, 'server/.env.local'), 'utf8')
  for (const line of env.split(/\r?\n/)) {
    const match = /^(?:DEEPSEEK_API_KEY|WECHAT_APP_ID|WECHAT_APP_SECRET)\s*=\s*(.+)$/.exec(line)
    if (!match) continue
    const value = match[1].trim().replace(/^['"]|['"]$/g, '')
    if (value.length >= 8) detectors.push(['local credential value', { test: content => content.includes(value) }])
  }
} catch (error) { if (error.code !== 'ENOENT') throw error }
try {
  const timetable = readFileSync(resolve(root, 'app/src/data/timetable.local.ts'), 'utf8')
  const values = new Set([...timetable.matchAll(/"(?:name|teacher|room|importedFrom|importKey)"\s*:\s*"([^"]+)"/g)].map(match => match[1]).filter(value => value.length >= 2))
  for (const value of values) detectors.push(['local timetable detail', { test: content => content.includes(value) }])
} catch (error) { if (error.code !== 'ENOENT') throw error }

const entries = []
if (args.length) {
  const commit = git(['rev-parse', '--verify', args[1] + '^{commit}']).toString().trim()
  for (const revision of git(['rev-list', commit]).toString().trim().split('\n')) {
    for (const entry of git(['ls-tree', '-rz', '--full-tree', revision]).toString('utf8').split('\0').filter(Boolean)) {
      const match = /^\d+ blob ([a-f0-9]+)\t([\s\S]+)$/.exec(entry)
      if (match) entries.push({ blob: match[1], path: match[2] })
      else throw new Error('Unexpected tree entry; review submodules before publishing')
    }
  }
} else {
  for (const entry of git(['ls-files', '--stage', '-z']).toString('utf8').split('\0').filter(Boolean)) {
    const match = /^\d+ ([a-f0-9]+) 0\t([\s\S]+)$/.exec(entry)
    if (!match) throw new Error('Resolve index conflicts before publishing')
    entries.push({ blob: match[1], path: match[2] })
  }
}
const findings = new Set(), scanned = new Set()
const paths = [...new Set(entries.map(entry => entry.path))]
const ignoreResult = spawnSync('git', ['check-ignore', '--no-index', '-z', '--stdin'], {
  cwd: root, input: paths.length ? paths.join('\0') + '\0' : '', encoding: 'utf8', maxBuffer: 16 * 1024 * 1024
})
if (ignoreResult.error || ![0, 1].includes(ignoreResult.status)) throw new Error('Could not verify Git ignore rules')
const ignored = new Set(ignoreResult.stdout.split('\0').filter(Boolean))
for (const entry of entries) {
  const safeExample = entry.path === 'server/.env.example'
  if ((ignored.has(entry.path) || prohibited.test(entry.path)) && !safeExample) findings.add(entry.path + ': private/local/generated file')
  if (scanned.has(entry.blob)) continue
  scanned.add(entry.blob)
  const content = git(['cat-file', 'blob', entry.blob]).toString('utf8')
  for (const [label, detector] of detectors) if (detector.test(content)) findings.add(entry.path + ': ' + label)
}
if (findings.size) {
  console.error('Public release check failed (values redacted):\n' + [...findings].slice(0, 60).join('\n'))
  if (findings.size > 60) console.error('Additional findings: ' + (findings.size - 60))
  process.exitCode = 1
} else console.log('Public release check passed: ' + scanned.size + ' unique Git blobs; ' + (args.length ? 'reachable history' : 'staged snapshot') + '.')
