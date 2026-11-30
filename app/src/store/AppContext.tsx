import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, ReactNode } from 'react'
import Taro from '@tarojs/taro'
import { flushSync } from 'react-dom'

import { THEMES, Theme } from '../constants'
import type { AppSettings, BgMode, Course, Semester } from '../constants'
import { autoWeekOf, clampWeek, currentWeekOf, fmtYmd } from '../utils/date'
import { flushState, loadState, saveState } from '../utils/storage'
import type { StoredState } from '../utils/storage'
import { applyTabBarTheme, watchTabBarTheme } from '../utils/tabbar'
import { backgroundDisplayUrl, preloadBackground, queueBackgroundCleanup } from '../utils/background'

interface AppState {
  themeKey: string
  theme: Theme
  isDark: boolean
  toggleDark: () => void
  setThemeKey: (k: string) => void

  week: number
  changeWeek: (delta: number) => void

  bgMode: BgMode
  setBgMode: (m: BgMode) => void
  bgUrl: string | null
  setBgUrl: (u: string | null) => void
  setBackground: (value: { mode: BgMode; url?: string | null; cardAlpha?: number }) => void
  cardAlpha: number
  setCardAlpha: (v: number) => void
  rowH: number
  setRowH: (v: number) => void
  fxOn: boolean
  setFxOn: (v: boolean) => void

  cornerRadius: number
  setCornerRadius: (v: number) => void
  showSat: boolean
  setShowSat: (v: boolean) => void
  showSun: boolean
  setShowSun: (v: boolean) => void
  showNonCurrentWeek: boolean
  setShowNonCurrentWeek: (v: boolean) => void
  simpleMode: boolean
  setSimpleMode: (v: boolean) => void

  semester: Semester
  semesters: Semester[]
  currentSemesterId: string
  setCurrentSemester: (id: string) => void
  addSemester: (name: string, copyCourses: boolean) => void
  updateSemester: (patch: Partial<Semester>) => void
  todayWeek: number
  weekOffset: number
  correctWeek: (target: number) => void

  /** 当前学期、未删除的课程 */
  courses: Course[]
  /** 全部课程（含回收站） */
  allCourses: Course[]
  addCourse: (data: Omit<Course, 'id'>) => void
  updateCourse: (course: Course) => void
  deleteCourse: (id: number) => void
  restoreCourse: (id: number) => void
  purgeCourse: (id: number) => void
}

const AppContext = createContext<AppState>(null as unknown as AppState)

export function AppProvider({ children }: { children: ReactNode }) {
  const [boot] = useState<StoredState>(loadState)

  const [semesters, setSemesters] = useState<Semester[]>(boot.semesters)
  const [currentSemesterId, setCurrentSemesterId] = useState<string>(boot.currentSemesterId)
  const [allCourses, setAllCourses] = useState<Course[]>(boot.courses)
  const [settings, setSettings] = useState<AppSettings>(boot.settings)

  const initialSemester =
    boot.semesters.find(s => s.id === boot.currentSemesterId) || boot.semesters[0]
  const [week, setWeekState] = useState<number>(() =>
    currentWeekOf(initialSemester, boot.settings.weekOffset)
  )

  const semester = useMemo(
    () => semesters.find(s => s.id === currentSemesterId) || semesters[0],
    [semesters, currentSemesterId]
  )

  const theme = THEMES[settings.themeKey] || THEMES.qingdai
  const isDark = theme.dark
  const latestState = useRef<StoredState>(boot)
  latestState.current = { semesters, courses: allCourses, settings, currentSemesterId }
  const displayBgUrl = useMemo(() => backgroundDisplayUrl(settings.bgUrl), [settings.bgUrl])

  // 设置变更统一落盘
  useEffect(() => {
    saveState({ semesters, courses: allCourses, settings, currentSemesterId })
  }, [semesters, allCourses, settings, currentSemesterId])

  useEffect(() => {
    const flush = () => { saveState(latestState.current); flushState() }
    const visibility = () => { if (document.visibilityState === 'hidden') flush() }
    const stopTabBarWatch = watchTabBarTheme()
    if (process.env.TARO_ENV === 'h5') {
      window.addEventListener('pagehide', flush)
      document.addEventListener('visibilitychange', visibility)
    } else Taro.onAppHide(flush)
    return () => {
      flush(); stopTabBarWatch()
      if (process.env.TARO_ENV === 'h5') {
        window.removeEventListener('pagehide', flush)
        document.removeEventListener('visibilitychange', visibility)
      } else Taro.offAppHide(flush)
    }
  }, [])

  useEffect(() => {
    if (settings.bgUrl) preloadBackground(settings.bgUrl).catch(() => {})
  }, [settings.bgUrl])

  // 主题联动原生 tabBar
  useLayoutEffect(() => {
    applyTabBarTheme(settings.themeKey)
  }, [settings.themeKey])

  const patchSettings = useCallback((patch: Partial<AppSettings>) => {
    const previous = latestState.current.settings
    if (Object.keys(patch).every(key => previous[key] === patch[key])) return
    // 同批多次设置先累加到待保存快照；系统中断拖拽时不依赖 React 完成下一帧。
    latestState.current = { ...latestState.current, settings: { ...previous, ...patch } }
    saveState(latestState.current)
    setSettings(prev => Object.keys(patch).every(key => prev[key] === patch[key]) ? prev : { ...prev, ...patch })
  }, [])

  const setBackground = useCallback((value: { mode: BgMode; url?: string | null; cardAlpha?: number }) => {
    const previous = latestState.current.settings.bgUrl
    if (value.url !== undefined && value.url !== previous) queueBackgroundCleanup(previous)
    // Taro 原生 tap 采用默认优先级；明确换肤在本次操作中提交，滑杆仍按普通批处理。
    flushSync(() => patchSettings({ bgMode: value.mode, ...(value.url !== undefined ? { bgUrl: value.url } : {}), ...(value.cardAlpha !== undefined ? { cardAlpha: value.cardAlpha } : {}) }))
  }, [patchSettings])

  const setThemeKey = useCallback(
    (k: string) => {
      const t = THEMES[k]
      if (!t) return
      flushSync(() => patchSettings({
        themeKey: k,
        lastLightTheme: !t.dark ? k : latestState.current.settings.lastLightTheme
      }))
    },
    [patchSettings]
  )

  const toggleDark = useCallback(() => {
    const current = latestState.current.settings
    const cur = THEMES[current.themeKey]
    const next = cur && cur.dark ? current.lastLightTheme || 'qingdai' : 'moye'
    flushSync(() => patchSettings({ themeKey: next }))
  }, [patchSettings])

  const changeWeek = useCallback(
    (delta: number) => {
      setWeekState(w => clampWeek(w + delta, semester.totalWeeks))
    },
    [semester.totalWeeks]
  )

  const correctWeek = useCallback(
    (target: number) => {
      const auto = autoWeekOf(semester)
      patchSettings({ weekOffset: target - auto })
      setWeekState(clampWeek(target, semester.totalWeeks))
    },
    [patchSettings, semester]
  )

  const updateSemester = useCallback(
    (patch: Partial<Semester>) => {
      const cur = semesters.find(s => s.id === currentSemesterId)
      if (!cur) return
      const next: Semester = { ...cur, ...patch }
      if (
        patch.startDate !== undefined ||
        patch.totalWeeks !== undefined ||
        patch.weekStart !== undefined
      ) {
        setWeekState(currentWeekOf(next, settings.weekOffset))
      }
      setSemesters(prev => prev.map(s => (s.id === currentSemesterId ? next : s)))
    },
    [semesters, currentSemesterId, settings.weekOffset]
  )

  const setCurrentSemester = useCallback(
    (id: string) => {
      const target = semesters.find(s => s.id === id)
      if (!target) return
      setCurrentSemesterId(id)
      setWeekState(currentWeekOf(target, settings.weekOffset))
    },
    [semesters, settings.weekOffset]
  )

  const addSemester = useCallback(
    (name: string, copyCourses: boolean) => {
      const base = semester
      const now = new Date()
      const offset = (now.getDay() + 6) % 7
      const start = new Date(now.getTime())
      start.setDate(now.getDate() - offset)
      const ns: Semester = {
        id: 'sem_' + now.getTime(),
        name: name || now.getFullYear() + '年新学期',
        startDate: copyCourses ? base.startDate : fmtYmd(start),
        totalWeeks: copyCourses ? base.totalWeeks : 20,
        periodsPerDay: base.periodsPerDay,
        periodTimes: base.periodTimes.map(p => ({ start: p.start, end: p.end })),
        weekStart: base.weekStart,
        holidays: copyCourses ? base.holidays.slice() : [],
        createdAt: now.toISOString()
      }
      setSemesters(prev => prev.concat([ns]))
      if (copyCourses) {
        setAllCourses(prev => {
          const maxId = prev.reduce((m, c) => (c.id > m ? c.id : m), 0)
          const copies: Course[] = prev
            .filter(c => !c.deletedAt && c.semesterId === base.id)
            .map((c, i) => ({
              ...c,
              id: maxId + 1 + i,
              semesterId: ns.id,
              deletedAt: undefined,
              dates: c.dates ? c.dates.slice() : undefined,
              slots: c.slots ? c.slots.map(s => ({ ...s, dates: s.dates ? s.dates.slice() : undefined })) : undefined
            }))
          return prev.concat(copies)
        })
      }
      setCurrentSemesterId(ns.id)
      setWeekState(currentWeekOf(ns, settings.weekOffset))
    },
    [semester, settings.weekOffset]
  )

  const addCourse = useCallback((data: Omit<Course, 'id'>) => {
    setAllCourses(prev => {
      const maxId = prev.reduce((m, c) => (c.id > m ? c.id : m), 0)
      return prev.concat([{ ...data, id: maxId + 1 }])
    })
  }, [])

  const updateCourse = useCallback((course: Course) => {
    setAllCourses(prev => prev.map(c => (c.id === course.id ? course : c)))
  }, [])

  const deleteCourse = useCallback((id: number) => {
    setAllCourses(prev =>
      prev.map(c => (c.id === id ? { ...c, deletedAt: Date.now() } : c))
    )
  }, [])

  const restoreCourse = useCallback((id: number) => {
    setAllCourses(prev => prev.map(c => (c.id === id ? { ...c, deletedAt: undefined } : c)))
  }, [])

  const purgeCourse = useCallback((id: number) => {
    setAllCourses(prev => prev.filter(c => c.id !== id))
  }, [])

  const courses = useMemo(
    () => allCourses.filter(c => c.semesterId === semester.id && !c.deletedAt),
    [allCourses, semester.id]
  )

  const todayWeek = currentWeekOf(semester, settings.weekOffset)

  const value: AppState = {
    themeKey: settings.themeKey,
    theme,
    isDark,
    toggleDark,
    setThemeKey,
    week,
    changeWeek,
    bgMode: settings.bgMode,
    setBgMode: (m: BgMode) => setBackground({ mode: m }),
    bgUrl: displayBgUrl,
    setBgUrl: (u: string | null) => patchSettings({ bgUrl: u }),
    setBackground,
    cardAlpha: settings.cardAlpha,
    setCardAlpha: (v: number) => patchSettings({ cardAlpha: v }),
    rowH: settings.rowH,
    setRowH: (v: number) => patchSettings({ rowH: v }),
    fxOn: settings.seasonFx,
    setFxOn: (v: boolean) => patchSettings({ seasonFx: v }),
    cornerRadius: settings.cornerRadius,
    setCornerRadius: (v: number) => patchSettings({ cornerRadius: v }),
    showSat: settings.showSat,
    setShowSat: (v: boolean) => patchSettings({ showSat: v }),
    showSun: settings.showSun,
    setShowSun: (v: boolean) => patchSettings({ showSun: v }),
    showNonCurrentWeek: settings.showNonCurrentWeek,
    setShowNonCurrentWeek: (v: boolean) => patchSettings({ showNonCurrentWeek: v }),
    simpleMode: settings.simpleMode,
    setSimpleMode: (v: boolean) => patchSettings({ simpleMode: v }),
    semester,
    semesters,
    currentSemesterId,
    setCurrentSemester,
    addSemester,
    updateSemester,
    todayWeek,
    weekOffset: settings.weekOffset,
    correctWeek,
    courses,
    allCourses,
    addCourse,
    updateCourse,
    deleteCourse,
    restoreCourse,
    purgeCourse
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  return useContext(AppContext)
}
