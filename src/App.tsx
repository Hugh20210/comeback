import React, { useCallback, useEffect, useMemo, useState } from 'react'
import HabitForm from './components/HabitForm'
import Paywall from './components/Paywall'
import type { Habit, Settings } from './types'
import {
  DEFAULT_SETTINGS,
  HABIT_COLORS,
  HABIT_EMOJIS,
  addDays,
  calcStreak,
  canAddHabit,
  exportData,
  freeLimit,
  heatmap,
  loadHabits,
  loadSettings,
  newId,
  requestNotificationPermission,
  saveHabits,
  saveSettings,
  scheduleReminders,
  todayDone,
  todayISO,
  totalStreak,
} from './lib'
import {
  isProUnlocked as checkPro,
  listenToPurchaseUpdates,
  purchasePro,
  restorePurchases,
} from './billing'

type Tab = 'today' | 'habits' | 'settings'

export default function App() {
  const [habits, setHabits] = useState<Habit[]>([])
  const [settings, setSettings] = useState<Settings>({ ...DEFAULT_SETTINGS })
  const [tab, setTab] = useState<Tab>('today')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Habit | null>(null)
  const [paywallOpen, setPaywallOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [loading, setLoading] = useState(true)
  const [restartHabit, setRestartHabit] = useState<Habit | null>(null)

  const today = todayISO()

  useEffect(() => {
    let alive = true
    ;(async () => {
      const [h, s] = await Promise.all([loadHabits(), loadSettings()])
      if (!alive) return
      setHabits(h)
      setSettings(s)
      setLoading(false)
    })()
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (loading) return
    void scheduleReminders(habits)
  }, [habits, loading])

  useEffect(() => {
    let alive = true
    void (async () => {
      const pro = await checkPro()
      if (!alive) return
      setSettings((p) => (p.proUnlocked === pro ? p : { ...p, proUnlocked: pro }))
      await listenToPurchaseUpdates((nextPro) => {
        if (alive) setSettings((p) => (p.proUnlocked === nextPro ? p : { ...p, proUnlocked: nextPro }))
      })
    })()
    return () => { alive = false }
  }, [])

  // 检测需要重启的习惯（漏签且从未展示过重启卡）
  useEffect(() => {
    if (loading || settings.restartCardSeen) return
    const needsRestart = habits.find((h) => !h.archived && calcStreak(h).needsRestart)
    if (needsRestart) setRestartHabit(needsRestart)
  }, [habits, loading, settings.restartCardSeen])

  const notify = useCallback((m: string) => {
    setToast(m)
    window.setTimeout(() => setToast(''), 2400)
  }, [])

  const persist = useCallback(async (next: Habit[]) => {
    setHabits(next)
    await saveHabits(next)
  }, [])

  const toggleCheck = useCallback((habit: Habit) => {
    const done = habit.completions.includes(today)
    const next = habits.map((h) =>
      h.id === habit.id
        ? {
            ...h,
            completions: done
              ? h.completions.filter((d) => d !== today)
              : [...h.completions, today].sort(),
          }
        : h
    )
    void persist(next)
    notify(done ? 'Undone. No judgment.' : 'Nice. That counts.')
  }, [habits, today, persist, notify])

  const openAdd = useCallback(() => {
    if (!canAddHabit(habits.filter((h) => !h.archived).length, settings)) {
      setPaywallOpen(true)
      return
    }
    setEditing(null)
    setFormOpen(true)
  }, [habits, settings])

  const submitHabit = useCallback((habit: Habit) => {
    const exists = habits.some((h) => h.id === habit.id)
    void persist(exists ? habits.map((h) => (h.id === habit.id ? habit : h)) : [...habits, habit])
    setFormOpen(false)
    notify(exists ? 'Habit updated' : 'Habit added')
  }, [habits, persist, notify])

  const deleteHabit = useCallback((id: string) => {
    void persist(habits.filter((h) => h.id !== id))
    setFormOpen(false)
    notify('Habit removed')
  }, [habits, persist])

  const unlock = useCallback(async () => {
    const r = await purchasePro()
    if (!r.ok) {
      if (!r.cancelled) notify(r.message)
      return
    }
    const next = { ...settings, proUnlocked: r.pro }
    setSettings(next)
    await saveSettings(next)
    setPaywallOpen(false)
    notify(r.pro ? 'Pro unlocked. Thank you!' : 'Purchase incomplete')
  }, [settings, notify])

  const restore = useCallback(async () => {
    const r = await restorePurchases()
    if (r.pro) {
      const next = { ...settings, proUnlocked: true }
      setSettings(next)
      await saveSettings(next)
      setPaywallOpen(false)
    }
    notify(r.message)
  }, [settings, notify])

  const streak = useMemo(() => totalStreak(habits, today), [habits, today])
  const doneCount = useMemo(() => todayDone(habits, today), [habits, today])
  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits])

  if (loading) {
    return (
      <div className="loading">
        <div className="loading-logo">🌱</div>
        <p>Getting things ready…</p>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <div className="app-scroll">
        {tab === 'today' && (
          <TodayView
            habits={activeHabits}
            streak={streak}
            doneCount={doneCount}
            today={today}
            onToggle={toggleCheck}
            onAdd={openAdd}
            onEdit={(h) => { setEditing(h); setFormOpen(true) }}
            onRestart={(h) => setRestartHabit(h)}
            onSample={async () => {
              const samples: Habit[] = [
                {
                  id: newId(), name: 'Drink water', emoji: '💧', color: HABIT_COLORS[2],
                  createdAt: today, archived: false, windowDays: 7, targetDays: 4,
                  completions: [addDays(today, -1), addDays(today, -2), addDays(today, -4), addDays(today, -5)],
                  reminderTime: '09:00',
                },
                {
                  id: newId(), name: 'Read 10 pages', emoji: '📖', color: HABIT_COLORS[0],
                  createdAt: today, archived: false, windowDays: 7, targetDays: 4,
                  completions: [addDays(today, -1), addDays(today, -3), addDays(today, -6)],
                  reminderTime: null,
                },
              ]
              await persist(samples)
              notify('Two sample habits added')
            }}
          />
        )}
        {tab === 'habits' && (
          <HabitsView
            habits={activeHabits}
            today={today}
            onToggle={toggleCheck}
            onAdd={openAdd}
            onEdit={(h) => { setEditing(h); setFormOpen(true) }}
            proUnlocked={settings.proUnlocked}
            onUnlock={() => setPaywallOpen(true)}
          />
        )}
        {tab === 'settings' && (
          <SettingsView
            habits={habits}
            settings={settings}
            setSettings={async (s) => { setSettings(s); await saveSettings(s) }}
            onExport={() => { void exportData(habits); notify('Backup exported') }}
            onNotify={async () => {
              const ok = await requestNotificationPermission()
              notify(ok ? 'Notifications enabled' : 'Please enable notifications in Settings')
            }}
            onUnlock={() => setPaywallOpen(true)}
          />
        )}
        <div className="bottom-space" />
      </div>

      {tab === 'today' && (
        <button className="fab" onClick={openAdd} aria-label="Add habit">+</button>
      )}

      <nav className="tabbar">
        <button className={tab === 'today' ? 'active' : ''} onClick={() => setTab('today')}>
          <span className="tab-icon">🏠</span><span>Today</span>
        </button>
        <button className={tab === 'habits' ? 'active' : ''} onClick={() => setTab('habits')}>
          <span className="tab-icon">🌱</span><span>Habits</span>
        </button>
        <button className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}>
          <span className="tab-icon">⚙️</span><span>Settings</span>
        </button>
      </nav>

      {formOpen && (
        <HabitForm
          initial={editing}
          defaultWindow={settings.defaultWindowDays}
          defaultTarget={settings.defaultTargetDays}
          onSubmit={submitHabit}
          onCancel={() => setFormOpen(false)}
          onDelete={deleteHabit}
        />
      )}

      {restartHabit && (
        <RestartCard
          habit={restartHabit}
          onDone={async () => {
            const s = { ...settings, restartCardSeen: true }
            setSettings(s)
            await saveSettings(s)
            setRestartHabit(null)
            notify('Welcome back. You\'re on track.')
          }}
          onClose={async () => {
            const s = { ...settings, restartCardSeen: true }
            setSettings(s)
            await saveSettings(s)
            setRestartHabit(null)
          }}
        />
      )}

      {paywallOpen && <Paywall onClose={() => setPaywallOpen(false)} onBuy={unlock} onRestore={restore} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

/* ============ 首页 ============ */
function TodayView({
  habits, streak, doneCount, today, onToggle, onAdd, onEdit, onRestart, onSample,
}: {
  habits: Habit[]
  streak: number
  doneCount: number
  today: string
  onToggle: (h: Habit) => void
  onAdd: () => void
  onEdit: (h: Habit) => void
  onRestart: (h: Habit) => void
  onSample: () => void
}) {
  const d = new Date()
  const weekday = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()]
  return (
    <>
      <header className="hero">
        <div className="hero-top">
          <div>
            <p className="hero-date">{weekday}, {d.getMonth() + 1}/{d.getDate()}</p>
            <h1>Comeback</h1>
            <p className="hero-tagline">No zero. No shame. Just come back.</p>
          </div>
          <div className="hero-icon">🌱</div>
        </div>
        <div className="hero-stats">
          <div>
            <strong>{streak}</strong>
            <span>flexible streak</span>
          </div>
          <div>
            <strong>{doneCount}/{habits.length}</strong>
            <span>done today</span>
          </div>
          <div>
            <strong>{habits.length}</strong>
            <span>habits</span>
          </div>
        </div>
      </header>

      <div className="manifesto">
        <span className="manifesto-icon">💛</span>
        <p><strong>Missed a day? That's fine.</strong><br />Your streak survives if you hit your target within the window.</p>
      </div>

      {habits.length === 0 ? (
        <div className="empty">
          <div className="empty-emoji">🌱</div>
          <h2>Start small. Really small.</h2>
          <p>Build habits that forgive you for being human. Miss a day, come back, keep your streak.</p>
          <button className="btn primary" onClick={onAdd}>Add your first habit</button>
          <button className="btn ghost" onClick={onSample}>Try with samples</button>
        </div>
      ) : (
        <div className="habit-list">
          <p className="list-caption">TODAY · tap to check in</p>
          {habits.map((habit) => (
            <HabitRow
              key={habit.id}
              habit={habit}
              today={today}
              onToggle={() => onToggle(habit)}
              onEdit={() => onEdit(habit)}
              onRestart={() => onRestart(habit)}
            />
          ))}
        </div>
      )}
    </>
  )
}

function HabitRow({ habit, today, onToggle, onEdit, onRestart }: {
  habit: Habit
  today: string
  onToggle: () => void
  onEdit: () => void
  onRestart: () => void
}) {
  const s = calcStreak(habit, today)
  const checked = habit.completions.includes(today)
  return (
    <div className={`habit-card ${checked ? 'checked' : ''} ${s.needsRestart ? 'needs-restart' : ''}`}>
      <button className="check-btn" onClick={onToggle} aria-label="check in">
        {checked ? '✓' : ''}
      </button>
      <button className="habit-main" onClick={onEdit}>
        <span className="habit-name"><span>{habit.emoji}</span> {habit.name}</span>
        <span className="habit-sub">
          {s.streak > 0 ? `${s.streak}-day flexible streak` : 'Starting fresh'} · {s.doneInWindow}/{habit.targetDays} this window
        </span>
        <span className="mini-bar">
          <span style={{ width: `${Math.min(100, (s.doneInWindow / habit.targetDays) * 100)}%`, background: habit.color }} />
        </span>
      </button>
      {s.needsRestart && !checked && (
        <button className="restart-chip" onClick={onRestart}>come back ›</button>
      )}
    </div>
  )
}

/* ============ 习惯列表页 ============ */
function HabitsView({ habits, today, onToggle, onAdd, onEdit, proUnlocked, onUnlock }: {
  habits: Habit[]
  today: string
  onToggle: (h: Habit) => void
  onAdd: () => void
  onEdit: (h: Habit) => void
  proUnlocked: boolean
  onUnlock: () => void
}) {
  return (
    <div className="page">
      <div className="page-head">
        <h1>Your habits</h1>
        <p>Each one has its own forgiving window</p>
      </div>
      {habits.map((h) => (
        <div className="habit-detail" key={h.id}>
          <div className="habit-detail-head">
            <span className="detail-emoji" style={{ background: `${h.color}22` }}>{h.emoji}</span>
            <div className="detail-info">
              <strong>{h.name}</strong>
              <span className="muted">{h.targetDays} days in {h.windowDays} keeps the streak</span>
            </div>
            <button className="btn small ghost" onClick={() => onEdit(h)}>Edit</button>
          </div>
          <Heatmap habit={h} today={today} />
          <button className="btn ghost full small" onClick={() => onToggle(h)}>
            {h.completions.includes(today) ? '✓ Checked in today — tap to undo' : 'Check in today'}
          </button>
        </div>
      ))}
      <button className="btn primary full" onClick={onAdd}>+ Add habit</button>
      {!proUnlocked && (
        <button className="pro-card" onClick={onUnlock}>
          <span>✨</span>
          <span><strong>Comeback Pro</strong><small>Unlimited habits + export</small></span>
          <span className="arrow">›</span>
        </button>
      )}
      <p className="muted tiny">Free plan: {freeLimit()} habits. No account, no ads, all on your device.</p>
    </div>
  )
}

function Heatmap({ habit, today }: { habit: Habit; today: string }) {
  const cells = heatmap(habit, 35, today)
  return (
    <div className="heatmap">
      {cells.map((c) => (
        <span
          key={c.date}
          className={`heat-cell ${c.done ? 'done' : ''}`}
          style={c.done ? { background: habit.color } : undefined}
          title={c.date}
        />
      ))}
    </div>
  )
}

/* ============ 设置页 ============ */
function SettingsView({ habits, settings, setSettings, onExport, onNotify, onUnlock }: {
  habits: Habit[]
  settings: Settings
  setSettings: (s: Settings) => void
  onExport: () => void
  onNotify: () => void
  onUnlock: () => void
}) {
  return (
    <div className="page">
      <div className="page-head"><h1>Settings</h1><p>Your data stays on your device</p></div>

      <section className={`panel pro-status ${settings.proUnlocked ? 'unlocked' : ''}`}>
        <span className="pro-icon">{settings.proUnlocked ? '👑' : '✨'}</span>
        <div>
          <strong>{settings.proUnlocked ? 'Pro unlocked' : 'Free plan'}</strong>
          <p className="muted">{settings.proUnlocked ? 'Everything is open' : `${habits.filter((h) => !h.archived).length} / ${freeLimit()} habits`}</p>
        </div>
        {!settings.proUnlocked && <button className="btn primary small" onClick={onUnlock}>Upgrade</button>}
      </section>

      <section className="panel">
        <h2>Forgiveness window</h2>
        <p className="muted">New habits default to this rule</p>
        <div className="rule-row">
          <label>Within</label>
          <select
            value={settings.defaultWindowDays}
            onChange={(e) => setSettings({ ...settings, defaultWindowDays: Number(e.target.value) })}
          >
            {[5, 7, 10, 14].map((n) => <option key={n} value={n}>{n} days</option>)}
          </select>
          <label>complete</label>
          <select
            value={settings.defaultTargetDays}
            onChange={(e) => setSettings({ ...settings, defaultTargetDays: Number(e.target.value) })}
          >
            {[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} days</option>)}
          </select>
        </div>
        <p className="hint">So missing a day never zeroes your streak.</p>
      </section>

      <section className="panel">
        <h2>Reminders</h2>
        <p className="muted">Gentle nudges, never guilt trips</p>
        <button className="btn ghost full" onClick={onNotify}>🔔 Enable notifications</button>
      </section>

      <section className="panel">
        <h2>Your data</h2>
        <p className="muted">No account. No cloud. Export anytime.</p>
        <button className="btn ghost full" onClick={onExport}>📤 Export backup</button>
      </section>

      <section className="panel">
        <h2>About</h2>
        <p className="muted">Comeback v1.0 · Built for humans who slip up.</p>
        <p className="muted tiny">No ads · No tracking · No account · Works offline</p>
      </section>
    </div>
  )
}

/* ============ 重启卡（90秒鼓励式） ============ */
function RestartCard({ habit, onDone, onClose }: {
  habit: Habit
  onDone: () => void
  onClose: () => void
}) {
  const [seconds, setSeconds] = useState(90)
  useEffect(() => {
    const t = window.setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000)
    return () => window.clearInterval(t)
  }, [])
  return (
    <div className="sheet-backdrop">
      <div className="sheet restart-sheet">
        <div className="sheet-handle" />
        <div className="restart-emoji">🌱</div>
        <h2>Welcome back.</h2>
        <p className="restart-text">
          You missed <strong>{habit.name}</strong>. That happens.<br /><br />
          Nothing was lost. Your streak is still here — just take 90 seconds to reset your intention.
        </p>
        <div className="restart-timer">
          <span>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
          <small>small steps count</small>
        </div>
        <button className="btn primary full big" disabled={seconds > 0} onClick={onDone}>
          {seconds > 0 ? 'Take a breath…' : "I'm back. Let's go."}
        </button>
        <button className="restart-skip" onClick={onClose}>Not now — I'll come back later</button>
      </div>
    </div>
  )
}
