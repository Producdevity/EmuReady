import { type RouterOutput } from '@/types/trpc'

type UsageWindow = RouterOutput['apiKeys']['usage'][number]

const DAY = 24 * 60 * 60 * 1000

// The server cuts its windows in its own time zone, so a start can be some hours off.
function getCount(windows: readonly UsageWindow[], start: number) {
  const window = windows.find((entry) => Math.abs(entry.windowStart.getTime() - start) < DAY)
  return window?.requestCount ?? 0
}

/** The last weeks up to this one, with 0 for a week without requests. Weeks start on Monday. */
export function getLastWeeks(windows: readonly UsageWindow[], count: number, now: Date) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const monday = today - ((now.getUTCDay() + 6) % 7) * DAY
  return Array.from({ length: count }, (_, index) => {
    const start = monday - (count - 1 - index) * 7 * DAY
    return { start: new Date(start), count: getCount(windows, start) }
  })
}

export function getThisMonth(windows: readonly UsageWindow[], now: Date) {
  return getCount(windows, Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
}
