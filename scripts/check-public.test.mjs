// node --test scripts/check-public.test.mjs
// All repositories and invented secrets are temporary; the real index is never touched.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const tempPrefix = 'mct-public-check-'
const scannerSource = join(projectRoot, 'scripts/check-public.mjs')
const ignoreSource = join(projectRoot, '.gitignore')
const inventedApiKey = () => ['s', 'k', '-', 'fixture_', 'a'.repeat(32)].join('')

async function repository(t) {
  const tempParent = resolve(tmpdir())
  const directory = await mkdtemp(join(tempParent, tempPrefix))
  t.after(async () => {
    const target = resolve(directory)
    assert.equal(target, directory, 'cleanup target must be the absolute mkdtemp result')
    assert.equal(dirname(target), tempParent, 'cleanup must stay directly within the selected temporary directory')
    assert.ok(basename(target).startsWith(tempPrefix), 'cleanup requires this test suite\'s unique prefix')
    assert.ok(basename(target).length > tempPrefix.length, 'cleanup cannot target the common prefix itself')
    await rm(target, { recursive: true, force: true })
  })
  // Hooks may inherit GIT_INDEX_FILE/GIT_WORK_TREE; never let those target the real repository.
  const environment = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.toUpperCase().startsWith('GIT_'))),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: join(directory, 'unused-global-git-config')
  }
  const git = args => execFileSync('git', ['-c', 'core.hooksPath=' + join(directory, 'unused-hooks'), ...args], {
    cwd: directory, env: environment, encoding: 'utf8', stdio: 'pipe'
  })
  const put = async (path, content) => {
    const destination = join(directory, path)
    await mkdir(dirname(destination), { recursive: true })
    await writeFile(destination, content, 'utf8')
  }
  const scan = (...args) => {
    const result = spawnSync(process.execPath, [join(directory, 'scripts/check-public.mjs'), ...args], {
      cwd: directory, env: environment, encoding: 'utf8', timeout: 30000
    })
    assert.equal(result.error, undefined, 'scanner must complete without spawning errors')
    assert.equal(result.signal, null, 'scanner must not be terminated')
    return { status: result.status, output: result.stdout + result.stderr }
  }
  git(['init', '--quiet'])
  git(['config', 'user.name', 'Public Check Fixture'])
  git(['config', 'user.email', 'fixture@example.invalid'])
  git(['config', 'commit.gpgsign', 'false'])
  await mkdir(join(directory, 'scripts'))
  await copyFile(scannerSource, join(directory, 'scripts/check-public.mjs'))
  await copyFile(ignoreSource, join(directory, '.gitignore'))
  await put('README.md', '# Public fixture\nOnly invented demonstration data.\n')
  await put('server/.env.example', 'DEEPSEEK_API_KEY=\nWECHAT_APP_SECRET=\nWECHAT_APP_ID=\n')
  git(['add', '--', '.gitignore', 'scripts/check-public.mjs', 'README.md', 'server/.env.example'])
  return { directory, git, put, scan }
}

function failedWithoutValues(result, values) {
  assert.equal(result.status, 1, 'private material must fail the public check')
  assert.match(result.output, /values redacted/)
  for (const value of values) {
    assert.equal(result.output.includes(value), false, 'scanner output must not contain the complete invented private value')
  }
}

test('a clean public index and its committed history allow the approved empty environment template', async t => {
  const fixture = await repository(t)
  const index = fixture.scan()
  assert.equal(index.status, 0, index.output)
  assert.match(index.output, /staged snapshot/)
  fixture.git(['commit', '--quiet', '-m', 'Public fixture'])
  const history = fixture.scan('--history', 'HEAD')
  assert.equal(history.status, 0, history.output)
  assert.match(history.output, /reachable history/)
})

test('force-added IDE state and private environment examples cannot bypass ignored-directory rules', async t => {
  const fixture = await repository(t)
  const privatePaths = ['.vscode/settings.json', '.codex/config.toml', 'private.credentials', 'profile.mobileprovision', 'Doc/.env.example', 'secrets/.env.example']
  for (const path of privatePaths) await fixture.put(path, 'invented fixture content\n')
  fixture.git(['add', '--force', '--', ...privatePaths])
  const result = fixture.scan()
  failedWithoutValues(result, [])
  for (const path of privatePaths) assert.ok(result.output.includes(path + ': private/local/generated file'), 'must reject ' + path)
})

test('the staged blob is checked even when the working file has already been cleaned', async t => {
  const fixture = await repository(t)
  const key = inventedApiKey()
  await fixture.put('source/config.txt', 'Temporary fixture value: ' + key + '\n')
  fixture.git(['add', '--', 'source/config.txt'])
  await fixture.put('source/config.txt', 'Safe working copy\n')
  const result = fixture.scan()
  failedWithoutValues(result, [key])
  assert.match(result.output, /source\/config\.txt: API key/)
})

test('removing a secret from the latest tree does not make its ancestor history publishable', async t => {
  const fixture = await repository(t)
  const key = inventedApiKey()
  await fixture.put('old-fixture.txt', 'Temporary fixture value: ' + key + '\n')
  fixture.git(['add', '--', 'old-fixture.txt'])
  fixture.git(['commit', '--quiet', '-m', 'Invented historical fixture'])
  fixture.git(['rm', '--quiet', '--', 'old-fixture.txt'])
  fixture.git(['commit', '--quiet', '-m', 'Remove historical fixture'])
  const index = fixture.scan()
  assert.equal(index.status, 0, index.output)
  const history = fixture.scan('--history', 'HEAD')
  failedWithoutValues(history, [key])
  assert.match(history.output, /old-fixture\.txt: API key/)
})

test('ignored paths in old commits are rejected even when their contents contain no token', async t => {
  const fixture = await repository(t)
  await fixture.put('.vscode/settings.json', '{}\n')
  fixture.git(['add', '--force', '--', '.vscode/settings.json'])
  fixture.git(['commit', '--quiet', '-m', 'Invented editor state'])
  fixture.git(['rm', '--quiet', '--', '.vscode/settings.json'])
  fixture.git(['commit', '--quiet', '-m', 'Remove editor state'])
  assert.equal(fixture.scan().status, 0)
  const history = fixture.scan('--history', 'HEAD')
  failedWithoutValues(history, [])
  assert.match(history.output, /\.vscode\/settings\.json: private\/local\/generated file/)
})

test('ignored local configuration supplies exact-value detection without exposing its contents', async t => {
  const fixture = await repository(t)
  const credential = ['Invented', 'Credential', 'for', 'privacy', 'test'].join(':')
  const courseName = ['Invented', 'Seminar', 'For', 'Scanner', 'Test'].join(' ')
  await fixture.put('server/.env.local', 'WECHAT_APP_SECRET=' + credential + '\n')
  await fixture.put('app/src/data/timetable.local.ts', JSON.stringify({ name: courseName }))
  await fixture.put('notes.txt', credential + '\n' + courseName + '\n')
  fixture.git(['add', '--', 'notes.txt'])
  const result = fixture.scan()
  failedWithoutValues(result, [credential, courseName])
  assert.match(result.output, /notes\.txt: local credential value/)
  assert.match(result.output, /notes\.txt: local timetable detail/)
  // The local inputs remain ignored and were never copied into the index.
  assert.equal(fixture.git(['ls-files', '--', 'server/.env.local', 'app/src/data/timetable.local.ts']).trim(), '')
  assert.ok((await readFile(join(fixture.directory, 'server/.env.local'), 'utf8')).includes(credential))
})
