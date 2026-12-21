import { logger } from '@/lib/logger'
import { ms } from '@/utils/time'
import { ApiCallBuffer } from './api-call-buffer'
import { parseApiClient } from './api-client'
import { type ClientUsageRepository } from './client-usage.repository'
import { utcDay } from './utc-day'

const WRITE_INTERVAL_MS = ms.minutes(1)
const RETENTION_DAYS = 365

function isFromOurWebsite(headers: Headers): boolean {
  return headers.get('sec-fetch-site') === 'same-origin'
}

export class ClientUsageRecorder {
  private readonly buffer = new ApiCallBuffer()
  private writeTimer: ReturnType<typeof setTimeout> | undefined
  private isWriting = false
  private lastCleanupDay = ''

  constructor(private readonly repository: ClientUsageRepository) {}

  record(headers: Headers, endpoints: string[]): void {
    if (endpoints.length === 0 || isFromOurWebsite(headers)) return

    const day = utcDay(new Date())
    const client = parseApiClient(headers.get('user-agent'))
    for (const endpoint of endpoints) this.buffer.add(day, client, endpoint)
    this.scheduleWrite()
  }

  private scheduleWrite(): void {
    if (this.writeTimer || this.isWriting) return
    this.writeTimer = setTimeout(() => void this.write(), WRITE_INTERVAL_MS)
    this.writeTimer.unref()
  }

  private async write(): Promise<void> {
    this.writeTimer = undefined
    this.isWriting = true
    const counts = this.buffer.takeAll()
    try {
      await this.repository.addCalls(counts)
      await this.deleteExpired()
    } catch (error) {
      this.buffer.putBack(counts)
      logger.error('[ClientUsage] Failed to write API call counts', error)
    }
    this.isWriting = false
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
