import { type ApiClient } from './api-client'

export interface ApiCallCount {
  day: string
  client: string
  version: string
  endpoint: string
  calls: number
}

const OTHER_CLIENTS = { client: 'other', version: '' }
const OTHER_VERSIONS = 'other'
export const MAX_VERSIONS_PER_CLIENT = 20
export const MAX_ROWS_PER_DAY = 5000

function rowKey(count: ApiCallCount): string {
  return [count.day, count.client, count.version, count.endpoint].join('/')
}

export class ApiCallBuffer {
  private counts = new Map<string, ApiCallCount>()
  private readonly rowsToday = new Set<string>()
  private readonly versionsToday = new Map<string, Set<string>>()
  private currentDay = ''

  add(day: string, client: ApiClient, endpoint: string): void {
    if (day !== this.currentDay) this.startDay(day)

    const version = this.limitVersion(client)
    const count = { day, client: client.name, version, endpoint, calls: 1 }
    this.merge(this.admits(count) ? count : { ...count, ...OTHER_CLIENTS })
  }

  get isEmpty(): boolean {
    return this.counts.size === 0
  }

  takeAll(): ApiCallCount[] {
    const taken = [...this.counts.values()]
    this.counts = new Map()
    return taken
  }

  putBack(counts: ApiCallCount[]): void {
    for (const count of counts) this.merge(count)
  }

  private startDay(day: string): void {
    this.currentDay = day
    this.rowsToday.clear()
    this.versionsToday.clear()
  }

  private limitVersion(client: ApiClient): string {
    const versions = this.versionsToday.get(client.name)
    if (!versions || versions.has(client.version)) return client.version
    return versions.size < MAX_VERSIONS_PER_CLIENT ? client.version : OTHER_VERSIONS
  }

  private admits(count: ApiCallCount): boolean {
    const key = rowKey(count)
    if (this.rowsToday.has(key)) return true
    if (this.rowsToday.size >= MAX_ROWS_PER_DAY) return false

    this.rowsToday.add(key)
    const versions = this.versionsToday.get(count.client)
    if (versions) versions.add(count.version)
    else this.versionsToday.set(count.client, new Set([count.version]))
    return true
  }

  private merge(count: ApiCallCount): void {
    const key = rowKey(count)
    const existing = this.counts.get(key)
    if (existing) existing.calls += count.calls
    else this.counts.set(key, { ...count })
  }
}
