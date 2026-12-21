export interface ApiCallCount {
  day: string
  client: string
  endpoint: string
  calls: number
}

const OTHER_CLIENTS = 'other'
// Callers choose their own name, so made-up names could otherwise fill the table.
export const MAX_CLIENTS_PER_DAY = 200

export class ApiCallBuffer {
  private counts = new Map<string, ApiCallCount>()
  private readonly clients = new Set<string>()
  private currentDay = ''

  add(day: string, client: string, endpoint: string): void {
    if (day !== this.currentDay) {
      this.currentDay = day
      this.clients.clear()
    }

    this.merge({
      day,
      client: this.admits(client) ? client : OTHER_CLIENTS,
      endpoint,
      calls: 1,
    })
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

  private admits(client: string): boolean {
    if (this.clients.has(client)) return true
    if (this.clients.size >= MAX_CLIENTS_PER_DAY) return false

    this.clients.add(client)
    return true
  }

  private merge(count: ApiCallCount): void {
    const key = `${count.day} ${count.client} ${count.endpoint}`
    const existing = this.counts.get(key)
    if (existing) existing.calls += count.calls
    else this.counts.set(key, { ...count })
  }
}
