import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { reviewableReportScope } from '@/features/reports/approval/server/report-approval.policy'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { ActivityService } from '@/server/services/activity.service'
import { createVerifiedDeveloperService } from '@/server/services/verified-developer.service'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, ReportReason, ReportStatus, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('verified-developers')
const { db } = fixtures
const repository = new VerifiedDeveloperRepository(db)
const service = createVerifiedDeveloperService(db)

type Catalog = Awaited<ReturnType<typeof fixtures.createReportCatalog>>

let admin: User
let developer: User
let otherDeveloper: User
let member: User
let verified: Catalog
let unverified: Catalog
let game: { id: string }
let device: { id: string }
let cpu: { id: string }

function viewer(user: User, permissions: string[] = []) {
  return { id: user.id, role: user.role, permissions }
}

beforeAll(async () => {
  ;[admin, developer, otherDeveloper, member] = await Promise.all([
    fixtures.createUser({ role: Role.ADMIN }),
    fixtures.createUser({ role: Role.DEVELOPER, name: `${fixtures.prefix}-searchable` }),
    fixtures.createUser({ role: Role.DEVELOPER }),
    fixtures.createUser(),
  ])
  ;[verified, unverified] = await Promise.all([
    fixtures.createReportCatalog(),
    fixtures.createReportCatalog(),
  ])
  ;[game, device, cpu] = await Promise.all([
    fixtures.createGame(),
    fixtures.createDevice(),
    fixtures.createCpu(),
  ])
  await db.verifiedDeveloper.createMany({
    data: [
      {
        userId: developer.id,
        emulatorId: verified.emulator.id,
        verifiedAt: new Date('2026-01-02'),
      },
      {
        userId: otherDeveloper.id,
        emulatorId: verified.emulator.id,
        verifiedAt: new Date('2026-01-01'),
        notes: 'first',
      },
    ],
  })
})

afterAll(fixtures.cleanup)

describe('VerifiedDeveloperRepository', () => {
  it('lists the emulators a developer is verified for', async () => {
    expect(await repository.emulatorIds(developer.id)).toEqual([verified.emulator.id])
    expect(await repository.emulators(developer.id)).toEqual([
      { id: verified.emulator.id, name: verified.emulator.name, logo: null },
    ])
    expect(await repository.emulatorIds(member.id)).toEqual([])
  })

  it('answers which author and emulator pairs are verified', async () => {
    const pairs = await repository.verifiedPairs([
      { userId: developer.id, emulatorId: verified.emulator.id },
      { userId: developer.id, emulatorId: unverified.emulator.id },
    ])

    expect(pairs.has(developer.id, verified.emulator.id)).toBe(true)
    expect(pairs.has(developer.id, unverified.emulator.id)).toBe(false)
    expect(pairs.has(null, verified.emulator.id)).toBe(false)
  })
})

describe('VerifiedDeveloperService', () => {
  it('lists verified developers newest first, filtered by emulator', async () => {
    const result = await service.list({ emulatorFilter: verified.emulator.id, page: 1, limit: 10 })

    expect(result.verifiedDevelopers.map((row) => row.userId)).toEqual([
      developer.id,
      otherDeveloper.id,
    ])
    expect(result.verifiedDevelopers[0]).toMatchObject({
      emulator: { id: verified.emulator.id },
      user: { id: developer.id, role: Role.DEVELOPER },
      verifier: null,
    })
    expect(result.pagination).toMatchObject({ total: 2, page: 1, limit: 10 })
  })

  it('finds verified developers by user name, emulator name or notes', async () => {
    const byName = await service.list({ search: 'searchable', page: 1, limit: 10 })
    const byNotes = await service.list({
      emulatorId: verified.emulator.id,
      search: 'FIRST',
      page: 1,
      limit: 10,
    })

    expect(byName.verifiedDevelopers.map((row) => row.userId)).toEqual([developer.id])
    expect(byNotes.verifiedDevelopers.map((row) => row.userId)).toEqual([otherDeveloper.id])
  })

  it('pages the list', async () => {
    const second = await service.list({ emulatorId: verified.emulator.id, page: 2, limit: 1 })

    expect(second.verifiedDevelopers.map((row) => row.userId)).toEqual([otherDeveloper.id])
    expect(second.pagination).toMatchObject({ total: 2, pages: 2 })
  })

  it('verifies developers once per emulator and refuses members', async () => {
    await expect(
      service.verify({ userId: member.id, emulatorId: verified.emulator.id, verifierId: admin.id }),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' })
    await expect(
      service.verify({
        userId: developer.id,
        emulatorId: verified.emulator.id,
        verifierId: admin.id,
      }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' })

    const created = await service.verify({
      userId: otherDeveloper.id,
      emulatorId: unverified.emulator.id,
      verifierId: admin.id,
      notes: 'added',
    })

    expect(created).toMatchObject({
      userId: otherDeveloper.id,
      emulatorId: unverified.emulator.id,
      verifiedBy: admin.id,
      notes: 'added',
      emulator: { id: unverified.emulator.id },
    })

    await expect(
      service.update({ id: created.id, emulatorId: verified.emulator.id }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' })
    const updated = await service.update({
      id: created.id,
      emulatorId: unverified.emulator.id,
      notes: 'moved',
    })
    expect(updated.verifiedDeveloper).toMatchObject({ notes: 'moved', verifier: { id: admin.id } })

    const removed = await service.remove(created.id)
    expect(removed.message).toContain(unverified.emulator.name)
    expect(await repository.isVerified(otherDeveloper.id, unverified.emulator.id)).toBe(false)
  })
})

describe('report review scope', () => {
  it('gives moderators every report and developers their verified emulators only', async () => {
    const verifiedOnly = { kind: 'emulators', emulatorIds: [verified.emulator.id] }

    expect(await reviewableReportScope(viewer(admin), repository)).toEqual({ kind: 'all' })
    expect(await reviewableReportScope(viewer(developer), repository)).toEqual(verifiedOnly)
    expect(
      await reviewableReportScope(viewer(developer, [PERMISSIONS.APPROVE_LISTINGS]), repository),
    ).toEqual(verifiedOnly)
    expect(await reviewableReportScope(viewer(member), repository)).toEqual({ kind: 'none' })
  })
})

describe('activity feed', () => {
  const activity = new ActivityService(db)
  const oldest = new Date('2000-01-01')
  let pendingOnVerified: Record<'handheld' | 'pc', string>
  let pendingOnUnverified: Record<'handheld' | 'pc', string>
  beforeAll(async () => {
    const author = await fixtures.createUser()
    const pending = { authorId: author.id, status: ApprovalStatus.PENDING, createdAt: oldest }
    const handheld = (catalog: Catalog) =>
      fixtures.createListing(catalog, { gameId: game.id, deviceId: device.id }, pending)
    const pc = (catalog: Catalog) =>
      fixtures.createPcListing(catalog, { gameId: game.id, cpuId: cpu.id }, pending)
    pendingOnVerified = {
      handheld: (await handheld(verified)).id,
      pc: (await pc(verified)).id,
    }
    pendingOnUnverified = {
      handheld: (await handheld(unverified)).id,
      pc: (await pc(unverified)).id,
    }
  })

  it('shows developers pending reports of their verified emulators only', async () => {
    const ids = (await activity.getCriticalActions(viewer(developer))).map((item) => item.id)

    expect(ids).toEqual(expect.arrayContaining(Object.values(pendingOnVerified)))
    expect(ids).not.toContain(pendingOnUnverified.handheld)
    expect(ids).not.toContain(pendingOnUnverified.pc)
  })

  it('shows moderators every pending report', async () => {
    const ids = (await activity.getCriticalActions(viewer(admin))).map((item) => item.id)

    expect(ids).toEqual(
      expect.arrayContaining([pendingOnVerified.handheld, pendingOnUnverified.handheld]),
    )
  })

  it('shows members no pending reports', async () => {
    const items = await activity.getCriticalActions(viewer(member))

    expect(items).toEqual([])
  })

  describe.each(['handheld', 'pc'] as const)('%s activity', (kind) => {
    async function report(catalog: Catalog, deleted = false) {
      const fields = { authorId: member.id, deletedAt: deleted ? new Date() : null }
      return kind === 'handheld'
        ? fixtures.createListing(catalog, { gameId: game.id, deviceId: device.id }, fields)
        : fixtures.createPcListing(catalog, { gameId: game.id, cpuId: cpu.id }, fields)
    }

    it('applies the developer scope, bans and deletion to recent comments', async () => {
      const banned = await fixtures.createUser()
      await db.userBan.create({ data: { userId: banned.id, reason: 'Spam' } })
      const comment = kind === 'handheld' ? fixtures.createComment : fixtures.createPcComment
      const target = await report(verified)
      const shown = await comment(target.id, member.id)
      const hidden = await comment(target.id, banned.id)
      const other = await comment((await report(unverified)).id, member.id)
      const removed = await comment((await report(verified, true)).id, member.id)
      const feed = (user: User, permissions: string[] = []) =>
        activity.getRecentComments('24h', 50, viewer(user, permissions))
      const visible = await feed(developer)
      expect(visible).toContainEqual(
        expect.objectContaining({
          id: shown.id,
          listingId: target.id,
          listingType: kind,
          authorId: member.id,
        }),
      )
      const ids = visible.map((row) => row.id)
      expect(ids).not.toContain(hidden.id)
      expect(ids).not.toContain(other.id)
      expect(ids).not.toContain(removed.id)
      expect(
        (await feed(developer, [PERMISSIONS.APPROVE_LISTINGS])).map((row) => row.id),
      ).not.toContain(other.id)
      const all = (await feed(admin)).map((row) => row.id)
      expect(all).toContain(other.id)
      expect(all).toContain(hidden.id)
      expect(all).not.toContain(removed.id)
    })

    it('counts active flags only on visible reports', async () => {
      const count = async () =>
        (await activity.getPlatformStats('24h', viewer(developer))).activeReportsCount
      const before = await count()
      async function flag(target: { id: string }, status: ReportStatus) {
        const data = { reportedById: admin.id, reason: ReportReason.SPAM, status }
        if (kind === 'handheld')
          return db.listingReport.create({ data: { ...data, listingId: target.id } })
        return db.pcListingReport.create({ data: { ...data, pcListingId: target.id } })
      }
      await flag(await report(verified), ReportStatus.PENDING)
      await flag(await report(verified), ReportStatus.UNDER_REVIEW)
      await flag(await report(verified), ReportStatus.RESOLVED)
      await flag(await report(verified, true), ReportStatus.PENDING)
      await flag(await report(unverified), ReportStatus.PENDING)
      expect(await count()).toBe(before + 2)
    })
  })
})
