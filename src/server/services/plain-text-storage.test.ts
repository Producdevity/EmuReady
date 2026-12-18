import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ReportCreateRepository } from '@/features/reports/create/server/report-create.repository'
import { prisma } from '@/server/db'
import { ApprovalStatus, PcOs, Role } from '@orm'
import type * as TrustServiceModule from '@/lib/trust/service'

const database = vi.hoisted(() => {
  const client = {
    $transaction: vi.fn((operation: (tx: unknown) => Promise<unknown>) => operation(client)),
    notificationEvent: { create: vi.fn().mockResolvedValue({ id: 'event-1' }) },
    listing: { findUnique: vi.fn(), create: vi.fn() },
    device: { findUnique: vi.fn() },
    pcListing: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn() },
    game: { findUnique: vi.fn() },
    cpu: { findUnique: vi.fn() },
    emulator: { findUnique: vi.fn() },
    performanceScale: { findUnique: vi.fn() },
    customFieldDefinition: { findMany: vi.fn().mockResolvedValue([]) },
    user: { update: vi.fn().mockResolvedValue({ trustScore: 0 }) },
    trustActionLog: { create: vi.fn().mockResolvedValue({}) },
  }
  return client
})
vi.mock('@/server/db', () => ({ prisma: database }))
vi.mock('@/lib/trust/service', async (importOriginal) => ({
  ...(await importOriginal<typeof TrustServiceModule>()),
  canUserAutoApprove: vi.fn().mockResolvedValue(false),
}))

const textExamples = [
  'resolution=1920x1080; connection=wifi',
  '1 < 2 > 0; 日本語 <3',
  'Use `javascript:` literally in **Markdown**',
  '<script>alert("literal example")</script>',
]

beforeEach(() => {
  vi.clearAllMocks()
  database.listing.findUnique.mockResolvedValue({ id: 'report', authorId: 'author' })
  database.pcListing.findFirst.mockResolvedValue(null)
  database.pcListing.findUnique.mockResolvedValue({ id: 'pc-report', authorId: 'author' })
  database.pcListing.create.mockResolvedValue({ id: 'pc-report', status: ApprovalStatus.PENDING })
  database.listing.create.mockResolvedValue({ id: 'report', status: ApprovalStatus.PENDING })
  database.device.findUnique.mockResolvedValue({ id: 'device' })
  database.game.findUnique.mockResolvedValue({ id: 'game', systemId: 'system' })
  database.cpu.findUnique.mockResolvedValue({ id: 'cpu' })
  database.emulator.findUnique.mockResolvedValue({ id: 'emulator', systems: [{ id: 'system' }] })
  database.performanceScale.findUnique.mockResolvedValue({ id: 1 })
})

describe.each(['handheld', 'pc'] as const)('%s compatibility report note storage', (kind) => {
  it.each(textExamples)(
    'preserves the notes %s while trimming surrounding whitespace',
    async (text) => {
      const author = { id: 'author', role: Role.USER }
      const notes = `  ${text}\n`
      const repository = new ReportCreateRepository(prisma)
      if (kind === 'handheld') {
        await repository.create({
          reportType: kind,
          author,
          report: {
            gameId: 'game',
            deviceId: 'device',
            emulatorId: 'emulator',
            performanceId: 1,
            notes,
          },
        })
      } else {
        await repository.create({
          reportType: kind,
          author,
          report: {
            gameId: 'game',
            cpuId: 'cpu',
            emulatorId: 'emulator',
            performanceId: 1,
            memorySize: 16,
            os: PcOs.LINUX,
            osVersion: 'test',
            notes,
          },
        })
      }
      const model = kind === 'pc' ? database.pcListing : database.listing
      expect(model.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ notes: text }) }),
      )
    },
  )
})
