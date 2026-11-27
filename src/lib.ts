import type { Habit, Settings, StreakResult } from './types'

export const DEFAULT_SETTINGS: Settings = {
  defaultWindowDays: 7,
  defaultTargetDays: 4,
  reminderHour: 9,
  proUnlocked: false,
  firstRunDone: false,
  restartCardSeen: false,
}

const ITEMS_KEY = '{{SECRET_m3v7kq2x}}'
const SETTINGS_KEY = '{{SECRET_w8n5p4rt}}'
const FREE_LIMIT = 3

export const HABIT_COLORS = [
  '#F59E0B',
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#EF4444',
  '#14B8A6',
  '#6366F1',
]

export const HABIT_EMOJIS = [
  '🏃', '📖', '🧘', '💧', '🥗', '😴', '✍️', '🎨',
  '🎸', '🚭', '💊', '🏋️', '🧹', '📵', '🌱', '☀️',
]

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function dateISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso)
  d.setDate(d.getDate() + days)
  return dateISO(d)
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000)
}

/**
 * 弹性连击算法 —— 本 App 的核心
 *
 * 传统习惯 App：漏一天 → 连击归零 → 用户羞耻放弃
 * Comeback：windowDays 天内完成 targetDays 天 → 连击延续
 *
 * 例：7天窗口内完成4天就算连击延续。
 * 用户漏了周一、周三，但周二、周四、周五、周六都完成了 → 连击不断。
 */
export function calcStreak(habit: Habit, today: string = todayISO()): StreakResult {
  const { windowDays, targetDays, completions } = habit
  const done = new Set(completions)

  // 统计窗口内（含今天）完成天数
  let doneInWindow = 0
  for (let i = 0; i < windowDays; i++) {
    const day = addDays(today, -i)
    if (done.has(day)) doneInWindow++
  }

  const needed = Math.max(0, targetDays - doneInWindow)

  // 窗口还剩几天（今天算一天）
  const daysLeft = windowDays - 1

  // 计算连击长度：从今天往前，连续满足「过去 windowDays 天完成 >= targetDays 天」的段数
  // 用「有效天数」表示更直观：完成的总天数（去重的连续习惯养成天数）
  let streak = 0
  let cursor = today
  // 如果今天还没完成，从昨天开始算
  if (!done.has(cursor)) cursor = addDays(cursor, -1)

  let guard = 0
  while (guard < 365) {
    guard++
    let windowDone = 0
    for (let i = 0; i < windowDays; i++) {
      if (done.has(addDays(cursor, -i))) windowDone++
    }
    if (windowDone >= targetDays) {
      streak++
      cursor = addDays(cursor, -1)
      // 往前跳过已完成日之间过长的空隙，避免虚高
    } else {
      break
    }
  }

  let status: StreakResult['status']
  let needsRestart = false
  if (doneInWindow >= targetDays) {
    status = needed === 0 && done.has(today) ? 'safe' : 'at-risk'
  } else if (doneInWindow > 0) {
    status = 'comeback'
    needsRestart = streak === 0
  } else {
    status = 'broken'
    needsRestart = true
  }

  return { streak, status, doneInWindow, needed, daysLeft, needsRestart }
}

/** 总连击：所有未归档习惯中，最长的弹性连击 */
export function totalStreak(habits: Habit[], today: string = todayISO()): number {
  const active = habits.filter((h) => !h.archived)
  if (!active.length) return 0
  return Math.max(...active.map((h) => calcStreak(h, today).streak))
}

/** 今日完成数 */
export function todayDone(habits: Habit[], today: string = todayISO()): number {
  return habits.filter((h) => !h.archived && h.completions.includes(today)).length
}

/** 连续完成天数（严格，用于展示「最佳记录」） */
export function bestStrictStreak(habit: Habit): number {
  const sorted = [...habit.completions].sort()
  let best = 0
  let current = 0
  let prev: string | null = null
  for (const day of sorted) {
    if (prev && daysBetween(prev, day) === 1) {
      current++
    } else {
      current = 1
    }
    best = Math.max(best, current)
    prev = day
  }
  return best
}

/** 生成最近 N 天的热力格数据 */
export function heatmap(habit: Habit, days: number = 91, today: string = todayISO()) {
  const done = new Set(habit.completions)
  const cells: { date: string; done: boolean }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(today, -i)
    cells.push({ date, done: done.has(date) })
  }
  return cells
}

export function canAddHabit(count: number, settings: Settings): boolean {
  return settings.proUnlocked || count < FREE_LIMIT
}

export function freeLimit(): number {
  return FREE_LIMIT
}

async function readStore(key: string): Promise<string | null> {
  try {
    const { Preferences } = await import('@capacitor/preferences')
    const { value } = await Preferences.get({ key })
    if (value) return value
  } catch {
    // browser fallback
  }
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export async function loadHabits(): Promise<Habit[]> {
  const raw = await readStore(ITEMS_KEY)
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (h): h is Habit =>
        !!h && typeof h === 'object' && typeof (h as Habit).id === 'string' &&
        typeof (h as Habit).name === 'string' && Array.isArray((h as Habit).completions)
    )
  } catch {
    return []
  }
}

export async function saveHabits(habits: Habit[]): Promise<void> {
  const value = JSON.stringify(habits)
  try {
    const { Preferences } = await import('@capacitor/preferences')
    await Preferences.set({ key: ITEMS_KEY, value })
  } catch {
    localStorage.setItem(ITEMS_KEY, value)
  }
}

export async function loadSettings(): Promise<Settings> {
  const raw = await readStore(SETTINGS_KEY)
  if (!raw) return { ...DEFAULT_SETTINGS }
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  const value = JSON.stringify(settings)
  try {
    const { Preferences } = await import('@capacitor/preferences')
    await Preferences.set({ key: SETTINGS_KEY, value })
  } catch {
    localStorage.setItem(SETTINGS_KEY, value)
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const r = await LocalNotifications.requestPermissions()
    return r.display === 'granted'
  } catch {
    return false
  }
}

export async function scheduleReminders(habits: Habit[]): Promise<void> {
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const pending = await LocalNotifications.getPending()
    const schedules: { id: number; title: string; body: string; schedule: { at: Date; repeats: boolean } }[] = []
    const keep = new Set<number>()

    habits.forEach((habit, hi) => {
      if (!habit.reminderTime || habit.archived) return
      const [hh, mm] = habit.reminderTime.split(':').map(Number)
      const at = new Date()
      at.setHours(hh, mm, 0, 0)
      if (at.getTime() <= Date.now()) at.setDate(at.getDate() + 1)
      const id = (hashId(habit.id) % 900000) + hi
      keep.add(id)
      schedules.push({
        id,
        title: `${habit.emoji} ${habit.name}`,
        body: 'A few minutes counts. Come back whenever you\'re ready.',
        schedule: { at, repeats: true },
      })
    })

    const cancel = pending.notifications.filter((n) => !keep.has(n.id)).map((n) => ({ id: n.id }))
    if (cancel.length) await LocalNotifications.cancel({ notifications: cancel })
    if (schedules.length) {
      await LocalNotifications.cancel({ notifications: schedules.map((s) => ({ id: s.id })) })
      await LocalNotifications.schedule({ notifications: schedules })
    }
  } catch {
    // browser preview
  }
}

function hashId(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export async function exportData(habits: Habit[]): Promise<void> {
  const payload = JSON.stringify(
    { app: 'comeback', version: 1, exportedAt: new Date().toISOString(), habits },
    null,
    2
  )
  try {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    const filename = `comeback-backup-${todayISO()}.json`
    const r = await Filesystem.writeFile({
      path: filename,
      data: payload,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    })
    await Share.share({ title: 'Comeback backup', url: r.uri })
  } catch {
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `comeback-backup-${todayISO()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }
}
