import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join, dirname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { resolveTimetableModule } from '../config/timetable.ts'

test('public selection works without private files and never switches merely because one exists', async t => {
  const root = await mkdtemp(join(tmpdir(), 'mct-timetable-fixture-'))
  t.after(async () => {
    const target = resolve(root)
    if (dirname(target) !== resolve(tmpdir()) || !basename(target).startsWith('mct-timetable-fixture-')) throw new Error('Unexpected test cleanup path')
    await rm(target, { recursive: true, force: true })
  })
  await mkdir(join(root, 'src/data'), { recursive: true })
  const demo = join(root, 'src/data/timetable.demo.ts')
  const local = join(root, 'src/data/timetable.local.ts')
  await writeFile(demo, 'export const TIMETABLE = null\n')
  assert.equal(resolveTimetableModule(root), demo)
  assert.throws(() => resolveTimetableModule(root, 'local'), /not found/)
  await writeFile(local, 'export const TIMETABLE = { id: "private-fixture-only", semester: null, courses: [] }\n')
  assert.equal(resolveTimetableModule(root), demo)
  assert.equal(resolveTimetableModule(root, 'local'), local)
  assert.throws(() => resolveTimetableModule(root, 'unknown'), /demo or local/)

  const bundled = await build({ entryPoints: [resolveTimetableModule(root)], bundle: true, write: false, metafile: true, platform: 'node' })
  assert.equal(bundled.outputFiles[0].text.includes('private-fixture-only'), false)
  assert.ok(Object.keys(bundled.metafile.inputs).every(path => !path.includes('timetable.local')))
})

test('actual public import bootstrap bundles only the demo module, without a private-data dependency', async () => {
  const appRoot = fileURLToPath(new URL('..', import.meta.url))
  const selected = resolveTimetableModule(appRoot)
  assert.equal(selected, resolve(appRoot, 'src/data/timetable.demo.ts'))
  const bundled = await build({
    entryPoints: [resolve(appRoot, 'src/utils/bundledImport.ts')],
    alias: { '@timetable-data': selected }, bundle: true, write: false,
    metafile: true, platform: 'node', format: 'cjs'
  })
  const inputs = Object.keys(bundled.metafile.inputs)
  assert.ok(inputs.some(path => path.includes('timetable.demo.ts')))
  assert.ok(inputs.every(path => !path.includes('timetable.local') && !path.includes('/private/') && !path.includes('/fixtures/')))
  const exported = { exports: {} }
  new Function('module', 'exports', bundled.outputFiles[0].text)(exported, exported.exports)
  const stored = { courses: [{ id: 1, name: 'Saved fictional course' }] }
  assert.equal(exported.exports.installBundledTimetable(stored, true), stored)
})
