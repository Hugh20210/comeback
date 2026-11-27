import { useState } from 'react'
import type { Habit } from '../types'
import { HABIT_COLORS, HABIT_EMOJIS, newId, todayISO } from '../lib'

interface Props {
  initial: Habit | null
  defaultWindow: number
  defaultTarget: number
  onSubmit: (h: Habit) => void
  onCancel: () => void
  onDelete: (id: string) => void
}

export default function HabitForm({ initial, defaultWindow, defaultTarget, onSubmit, onCancel, onDelete }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [emoji, setEmoji] = useState(initial?.emoji ?? HABIT_EMOJIS[0])
  const [color, setColor] = useState(initial?.color ?? HABIT_COLORS[0])
  const [windowDays, setWindowDays] = useState(initial?.windowDays ?? defaultWindow)
  const [targetDays, setTargetDays] = useState(initial?.targetDays ?? defaultTarget)
  const [reminderTime, setReminderTime] = useState(initial?.reminderTime ?? '09:00')
  const [error, setError] = useState('')

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setError('Give it a name'); return }
    if (targetDays > windowDays) { setError('Target can\'t exceed window'); return }
    onSubmit({
      id: initial?.id ?? newId(),
      name: name.trim(),
      emoji,
      color,
      createdAt: initial?.createdAt ?? todayISO(),
      archived: false,
      windowDays,
      targetDays,
      completions: initial?.completions ?? [],
      reminderTime: reminderTime || null,
    })
  }

  return (
    <div className="sheet-backdrop" onClick={onCancel}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <form onSubmit={submit}>
          <div className="sheet-head">
            <h2>{initial ? 'Edit habit' : 'New habit'}</h2>
            <button type="button" className="icon-btn" onClick={onCancel}>✕</button>
          </div>

          <div className="field">
            <label>What do you want to come back to?</label>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Drink water" maxLength={40} />
          </div>

          <div className="field">
            <label>Pick an icon</label>
            <div className="emoji-grid">
              {HABIT_EMOJIS.slice(0, 12).map((e) => (
                <button type="button" key={e} className={`emoji-chip ${emoji === e ? 'active' : ''}`} onClick={() => setEmoji(e)}>{e}</button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Color</label>
            <div className="color-grid">
              {HABIT_COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={`color-chip ${color === c ? 'active' : ''}`}
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
          </div>

          <div className="field">
            <label>Your forgiving rule</label>
            <div className="rule-row">
              <span>Complete</span>
              <select value={targetDays} onChange={(e) => setTargetDays(Number(e.target.value))}>
                {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} days</option>)}
              </select>
              <span>within</span>
              <select value={windowDays} onChange={(e) => setWindowDays(Number(e.target.value))}>
                {[5, 7, 10, 14].map((n) => <option key={n} value={n}>{n} days</option>)}
              </select>
            </div>
            <p className="hint">Example: 4 of 7 days keeps your streak alive.</p>
          </div>

          <div className="field">
            <label>Gentle reminder (optional)</label>
            <input type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} />
          </div>

          {error && <p className="form-error">{error}</p>}

          <div className="sheet-actions">
            {initial && (
              <button type="button" className="btn danger" onClick={() => {
                if (window.confirm('Delete this habit?')) onDelete(initial.id)
              }}>Delete</button>
            )}
            <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
            <button type="submit" className="btn primary">{initial ? 'Save' : 'Add habit'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}
