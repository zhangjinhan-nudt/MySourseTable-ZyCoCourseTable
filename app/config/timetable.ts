import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

/** Local data is opt-in, even when a private timetable exists beside the source. */
export function resolveTimetableModule(appRoot: string, mode = 'demo'): string {
  if (mode !== 'demo' && mode !== 'local') throw new Error('COURSE_TIMETABLE must be demo or local')
  const filename = mode === 'local' ? 'timetable.local.ts' : 'timetable.demo.ts'
  const selected = resolve(appRoot, 'src/data', filename)
  if (!existsSync(selected)) throw new Error('Timetable module not found: ' + filename)
  return selected
}
