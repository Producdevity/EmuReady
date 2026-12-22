import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { appRouter } from '@/server/api/root'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import {
  getApprovedListingsForSitemap,
  getApprovedPcListingsForSitemap,
  getListingForSEO,
  getPcListingForSEO,
} from '@/server/db/seo-queries'
import { getUserContributionBreakdown } from '@/server/services/contributors.service'
import { PERMISSIONS } from '@/utils/permission-system'
import { ReportReason, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}))

const fixtures = createRepositoryFixtures('report-deleted-visibility')
const { db } = fixtures

afterAll(fixtures.cleanup)

function context(user: User | null, permissions: string[]) {
  return {
    prisma: db,
    headers: new Headers(),
    session: user && {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions,
        showNsfw: false,
      },
    },
  }
}

function api(user: User | null, permissions: string[] = []) {
  return appRouter.createCaller(context(user, permissions))
}

function app(user: User | null, permissions: string[] = []) {
  const mobile = { ...context(user, permissions), viewerId: user?.id ?? null, apiKey: null }
  return {
    listings: mobileListingsRouter.createCaller(mobile),
    pcListings: mobilePcListingsRouter.createCaller(mobile),
  }
}

interface Scene {
  reportId: string
  gameId: string
  hardwareId: string
  emulatorId: string
  author: User
  reader: User
  moderator: User
  staffReader: User
  flagId: string
}

async function createPeople() {
  const [author, reader, moderator, staffReader, game, catalog] = await Promise.all([
    fixtures.createUser(),
    fixtures.createUser(),
    fixtures.createUser({ role: Role.SUPER_ADMIN }),
    fixtures.createUser({ role: Role.MODERATOR }),
    fixtures.createGame(),
    fixtures.createReportCatalog(),
  ])
  await db.userFollow.create({ data: { followerId: reader.id, followingId: author.id } })
  await db.gameFollow.create({ data: { userId: reader.id, gameId: game.id } })
  return { author, reader, moderator, staffReader, game, catalog }
}

const STAFF = [
  PERMISSIONS.DELETE_ANY_LISTING,
  PERMISSIONS.EDIT_ANY_LISTING,
  PERMISSIONS.APPROVE_LISTINGS,
  PERMISSIONS.VIEW_USER_BANS,
  PERMISSIONS.VIEW_STATISTICS,
]

/** May review reports and flags, but not manage deleted ones. */
const STAFF_READER = [PERMISSIONS.APPROVE_LISTINGS, PERMISSIONS.VIEW_USER_BANS]

type Places = Record<string, (scene: Scene) => Promise<number>>

function matching(items: { id: string }[], reportId: string) {
  return items.filter((item) => item.id === reportId).length
}

function found(value: unknown) {
  return value ? 1 : 0
}

function refused(error: unknown) {
  if (error instanceof Error && 'code' in error && error.code === 'NOT_FOUND') return null
  throw error
}

const kinds = [
  {
    kind: 'handheld' as const,
    async createScene(): Promise<Scene> {
      const { game, catalog, ...people } = await createPeople()
      const device = await fixtures.createDevice()
      const { id: listingId } = await fixtures.createListing(
        catalog,
        { gameId: game.id, deviceId: device.id },
        { authorId: people.author.id },
      )
      const userId = people.reader.id
      await fixtures.createComment(listingId, userId)
      await db.vote.create({ data: { listingId, userId, value: true } })
      await db.listingBookmark.create({ data: { listingId, userId } })
      const flag = await db.listingReport.create({
        data: { listingId, reportedById: userId, reason: ReportReason.SPAM },
      })
      return {
        reportId: listingId,
        gameId: game.id,
        hardwareId: device.id,
        emulatorId: catalog.emulator.id,
        flagId: flag.id,
        ...people,
      }
    },
    remove: (scene: Scene) => api(scene.moderator, STAFF).listings.delete({ id: scene.reportId }),
    restore: (scene: Scene) => api(scene.moderator, STAFF).listings.restore({ id: scene.reportId }),
    places: {
      'the report list': async (scene) =>
        matching(
          (await api(null).listings.get({ emulatorIds: [scene.emulatorId] })).listings,
          scene.reportId,
        ),
      'the report page': async (scene) =>
        found(await api(scene.reader).listings.byId({ id: scene.reportId }).catch(refused)),
      'the app report list': async (scene) =>
        matching(
          (await app(null).listings.get({ emulatorIds: [scene.emulatorId] })).listings,
          scene.reportId,
        ),
      'the app report page': async (scene) =>
        found(await app(scene.reader).listings.byId({ id: scene.reportId }).catch(refused)),
      'the app report page for staff': async (scene) =>
        found(
          await app(scene.moderator, STAFF).listings.byId({ id: scene.reportId }).catch(refused),
        ),
      'the app game list': async (scene) =>
        matching(
          (await app(null).listings.byGamePaged({ gameId: scene.gameId })).items,
          scene.reportId,
        ),
      'the older app game list': async (scene) =>
        matching(
          (await app(null).listings.byGame({ gameId: scene.gameId })).listings,
          scene.reportId,
        ),
      'the game page': async (scene) =>
        (await api(null).gameReports.handheld({ gameId: scene.gameId })).pagination.total,
      'the comments': async (scene) =>
        found(
          await api(scene.reader)
            .listings.getSortedComments({ listingId: scene.reportId })
            .catch(refused),
        ),
      'the sitemap': async (scene) =>
        matching(await getApprovedListingsForSitemap(100_000), scene.reportId),
      'the search engine page data': async (scene) => found(await getListingForSEO(scene.reportId)),
      bookmarks: async (scene) => {
        const saved = await api(scene.reader).bookmarks.getListingBookmarks({
          userId: scene.reader.id,
        })
        return saved.visibility === 'hidden' ? 0 : saved.items.length
      },
      'the bookmark count': async (scene) => {
        const saved = await api(scene.reader).bookmarks.getCounts({ userId: scene.reader.id })
        return saved.visibility === 'hidden' ? 0 : saved.counts.listingBookmarks
      },
      'the flag queue': async (scene) =>
        (
          await api(scene.moderator, STAFF).listingReports.getUserReportStats({
            userId: scene.author.id,
          })
        ).totalReports,
      'the admin list': async (scene) =>
        matching(
          (
            await api(scene.moderator, STAFF).listings.getAllListings({
              emulatorFilter: scene.emulatorId,
            })
          ).listings,
          scene.reportId,
        ),
      'the flag': async (scene) =>
        found(
          await api(scene.staffReader, STAFF_READER)
            .listingReports.byId({ id: scene.flagId })
            .catch(refused),
        ),
      'the device list count': async (scene) =>
        (await api(null).devices.byId({ id: scene.hardwareId }))?._count.listings ?? 0,
    } satisfies Places as Places,
  },
  {
    kind: 'pc' as const,
    async createScene(): Promise<Scene> {
      const { game, catalog, ...people } = await createPeople()
      const cpu = await fixtures.createCpu()
      const { id: pcListingId } = await fixtures.createPcListing(
        catalog,
        { gameId: game.id, cpuId: cpu.id },
        { authorId: people.author.id },
      )
      const userId = people.reader.id
      await fixtures.createPcComment(pcListingId, userId)
      await db.pcListingVote.create({ data: { pcListingId, userId, value: true } })
      await db.pcListingBookmark.create({ data: { pcListingId, userId } })
      const flag = await db.pcListingReport.create({
        data: { pcListingId, reportedById: userId, reason: ReportReason.SPAM },
      })
      return {
        reportId: pcListingId,
        gameId: game.id,
        hardwareId: cpu.id,
        emulatorId: catalog.emulator.id,
        flagId: flag.id,
        ...people,
      }
    },
    remove: (scene: Scene) => api(scene.moderator, STAFF).pcListings.delete({ id: scene.reportId }),
    restore: (scene: Scene) =>
      api(scene.moderator, STAFF).pcListings.restore({ id: scene.reportId }),
    places: {
      'the report list': async (scene) =>
        matching(
          (await api(null).pcListings.get({ emulatorIds: [scene.emulatorId] })).pcListings,
          scene.reportId,
        ),
      'the report page': async (scene) =>
        found(await api(scene.reader).pcListings.byId({ id: scene.reportId }).catch(refused)),
      'the app report list': async (scene) =>
        matching(
          (await app(null).pcListings.get({ emulatorIds: [scene.emulatorId] })).listings,
          scene.reportId,
        ),
      'the app report page': async (scene) =>
        found(await app(scene.reader).pcListings.byId({ id: scene.reportId }).catch(refused)),
      'the app report page for staff': async (scene) =>
        found(
          await app(scene.moderator, STAFF).pcListings.byId({ id: scene.reportId }).catch(refused),
        ),
      'the app game list': async (scene) =>
        matching(
          (await app(null).pcListings.byGamePaged({ gameId: scene.gameId })).items,
          scene.reportId,
        ),
      'the game page': async (scene) =>
        (await api(null).gameReports.pc({ gameId: scene.gameId })).pagination.total,
      'the comments': async (scene) =>
        found(
          await api(scene.reader)
            .pcListings.getComments({ pcListingId: scene.reportId })
            .catch(refused),
        ),
      'the sitemap': async (scene) =>
        matching(await getApprovedPcListingsForSitemap(100_000), scene.reportId),
      'the search engine page data': async (scene) =>
        found(await getPcListingForSEO(scene.reportId)),
      bookmarks: async (scene) => {
        const saved = await api(scene.reader).bookmarks.getPcListingBookmarks({
          userId: scene.reader.id,
        })
        return saved.visibility === 'hidden' ? 0 : saved.items.length
      },
      'the bookmark count': async (scene) => {
        const saved = await api(scene.reader).bookmarks.getCounts({ userId: scene.reader.id })
        return saved.visibility === 'hidden' ? 0 : saved.counts.pcListingBookmarks
      },
      'the admin list': async (scene) =>
        matching(
          (
            await api(scene.moderator, STAFF).pcListings.getAll({
              emulatorFilter: scene.emulatorId,
            })
          ).pcListings,
          scene.reportId,
        ),
      'the flag': async (scene) =>
        found(
          await api(scene.staffReader, STAFF_READER)
            .pcListingReports.byId({ id: scene.flagId })
            .catch(refused),
        ),
      'the CPU list count': async (scene) =>
        (await api(null).cpus.byId({ id: scene.hardwareId })).pcListingCount,
    } satisfies Places as Places,
  },
]

describe.each(kinds)('a deleted $kind report', (kind) => {
  const places: Places = {
    ...kind.places,
    'the report page for staff who cannot restore': async (scene) => {
      const caller = api(scene.staffReader, STAFF_READER)
      const page = kind.kind === 'handheld' ? caller.listings : caller.pcListings
      return found(await page.byId({ id: scene.reportId }).catch(refused))
    },
    'the moderator panel': async (scene) =>
      found(
        await api(scene.staffReader, STAFF_READER)
          .listings.moderatorInfo({ id: scene.reportId, type: kind.kind })
          .catch(refused),
      ),
    'the activity feed': async (scene) =>
      (await api(scene.reader).social.getActivityFeed({ scope: 'following' })).pagination.total,
    'the public profile': async (scene) => {
      const profile = await api(scene.reader).users.getUserById({ userId: scene.author.id })
      return kind.kind === 'handheld' ? profile._count.listings : profile._count.pcListings
    },
    'the report history of the author': async (scene) =>
      (await api(scene.author).reportHistory.get({ kind: kind.kind })).pagination.total,
    'the contributor ranking': async (scene) =>
      (await getUserContributionBreakdown(db, scene.author.id)).total,
  }
  let scene: Scene

  beforeAll(async () => {
    scene = await kind.createScene()
  })

  async function look() {
    const seen: Record<string, number> = {}
    for (const [place, count] of Object.entries(places)) seen[place] = await count(scene)
    return seen
  }

  it('leaves every list, count and page, and comes back with a restore', async () => {
    const everywhere = Object.fromEntries(Object.keys(places).map((place) => [place, 1]))
    const nowhere = Object.fromEntries(Object.keys(places).map((place) => [place, 0]))

    expect(await look()).toEqual(everywhere)
    await kind.remove(scene)
    expect(await look()).toEqual(nowhere)
    await kind.restore(scene)
    expect(await look()).toEqual(everywhere)
  })
})
