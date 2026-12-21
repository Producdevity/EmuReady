import { type ApiClient } from './api-client'

export interface ApiCallCount {
  day: string
  client: string
  version: string
  endpoint: string
  calls: number
}

const OTHER_CLIENTS: ApiClient = { name: 'other', version: '' }
export const MAX_CLIENT_VERSIONS_PER_DAY = 200

export class ApiCallBuffer {
  private counts = new Map<string, ApiCallCount>()
  private readonly clientVersions = new Set<string>()
  private currentDay = ''

  add(day: string, client: ApiClient, endpoint: string): void {
    if (day !== this.currentDay) {
      this.currentDay = day
      this.clientVersions.clear()
    }

    const { name, version } = this.admits(client) ? client : OTHER_CLIENTS
    this.merge({ day, client: name, version, endpoint, calls: 1 })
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

  private admits(client: ApiClient): boolean {
    const clientVersion = `${client.name}/${client.version}`
    if (this.clientVersions.has(clientVersion)) return true
    if (this.clientVersions.size >= MAX_CLIENT_VERSIONS_PER_DAY) return false

    this.clientVersions.add(clientVersion)
    return true
  }

  private merge(count: ApiCallCount): void {
    const key = [count.day, count.client, count.version, count.endpoint].join('/')
    const existing = this.counts.get(key)
    if (existing) existing.calls += count.calls
    else this.counts.set(key, { ...count })
  }
}
