import type { AnalyticsSummary } from './analytics'
import type { report } from './script-stats'

type Scripts = ReturnType<typeof report>
export function combine(requests: AnalyticsSummary, scripts: Scripts) {
  const dates = new Map(scripts.days.map((d) => [d.date, d.starts]))
  const daily = requests.daily.map(({ date, count }) => {
    const starts = dates.get(date) ?? 0
    return { date, requests: count, starts, total: count + starts }
  })
  const hourly = requests.hourly.map(({ timestamp, count }) => {
    const starts = scripts.hours?.[timestamp.slice(0, 13)] ?? 0
    return { date: timestamp, requests: count, starts, total: count + starts }
  })
  const sum = (n: number) => daily.slice(-n).reduce((t, d) => t + d.total, 0)
  return {
    today: sum(1),
    yesterday: sum(2) - sum(1),
    last7: sum(7),
    last30: sum(30),
    total: requests.total + scripts.all,
    requests: requests.total,
    starts: scripts.all,
    daily,
    hourly,
  }
}
