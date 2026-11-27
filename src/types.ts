export interface Habit {
  id: string
  name: string
  emoji: string
  color: string
  createdAt: string
  archived: boolean
  // 弹性窗口：windowDays 天内完成 targetDays 天就算连击延续
  windowDays: number
  targetDays: number
  // 打卡日期 ISO 数组
  completions: string[]
  // 提醒时间（HH:mm），null = 不提醒
  reminderTime: string | null
}

export interface Settings {
  // 全局默认弹性规则
  defaultWindowDays: number
  defaultTargetDays: number
  reminderHour: number
  proUnlocked: boolean
  firstRunDone: boolean
  // 是否显示过重启卡引导
  restartCardSeen: boolean
}

export interface StreakResult {
  streak: number
  status: 'safe' | 'at-risk' | 'comeback' | 'broken'
  // 窗口内已完成天数
  doneInWindow: number
  // 还需要几天才能保住连击
  needed: number
  // 距离窗口结束还有几天
  daysLeft: number
  // 是否处于「刚断签，需要重启」状态
  needsRestart: boolean
}
