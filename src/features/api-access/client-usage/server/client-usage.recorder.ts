import { logger } from '@/lib/logger'
import { ms } from '@/utils/time'
import { ApiCallBuffer } from './api-call-buffer'
import { clientName } from './client-name'
import { type ClientUsageRepository } from './client-usage.repository'
import { utcDay } from './utc-day'

const WRITE_INTERVAL_MS = ms.minutes(1)
const RETENTION_DAYS = 365

// Counts calls in memory and writes them once a minute, so requests never wait for the database. A
// server that stops loses at most its last minute.
export class ClientUsageRecorder {
  private readonly buffer = new ApiCallBuffer()
  private writeTimer: ReturnType<typeof setTimeout> | undefined
  private lastCleanupDay = ''

  constructor(private readonly repository: ClientUsageRepository) {}

  record(headers: Headers, endpoints: string[]): void {
    if (endpoints.length === 0) return
    // Browsers set this header themselves, so it marks the website's own requests.
    if (headers.get('sec-fetch-site') === 'same-origin') return

    const day = utcDay(new Date())
    const client = clientName(headers.get('user-agent'))
    for (const endpoint of endpoints) this.buffer.add(day, client, endpoint)
    this.scheduleWrite()
  }

  private scheduleWrite(): void {
    if (this.writeTimer) return
    this.writeTimer = setTimeout(() => void this.write(), WRITE_INTERVAL_MS)
    this.writeTimer.unref()
  }

  // The timer stays set until the write ends, so a slow database never gets a second write.
  private async write(): Promise<void> {
    const counts = this.buffer.takeAll()
    try {
      await this.repository.addCalls(counts)
      await this.deleteExpired()
    } catch (error) {
      this.buffer.putBack(counts)
      logger.error('[ClientUsage] Failed to write API call counts', error)
    }
    this.writeTimer = undefined
    if (!this.buffer.isEmpty) this.scheduleWrite()
  }

  private async deleteExpired(): Promise<void> {
    const today = utcDay(new Date())
    if (today === this.lastCleanupDay) return

    try {
      await this.repository.deleteBefore(new Date(Date.parse(today) - ms.days(RETENTION_DAYS)))
      this.lastCleanupDay = today
    } catch (error) {
      logger.error('[ClientUsage] Failed to delete expired API call counts', error)
    }
  }
}
