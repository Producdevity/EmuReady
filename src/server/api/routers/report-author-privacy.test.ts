import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pcListingAdminInclude } from '@/server/api/utils/pcListingHelpers'
import { prisma } from '@/server/db'
import { ListingsRepository } from '@/server/repositories/listings.repository'
import { PcListingsRepository } from '@/server/repositories/pc-listings.repository'
import { ApprovalStatus, PcOs, Role } from '@orm/client'
import { coreRouter as handheldRouter } from './listings/core'
import { mobileListingsRouter } from './mobile/listings'
import { mobilePcListingsRouter } from './mobile/pcListings'
import { coreRouter as pcRouter } from './pcListings/core'

vi.unmock('@orm')
vi.unmock('@orm/client')
vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')
vi.unmock('@/server/api/mobileContext')

const REPORT_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const VIEWER_ID = '00000000-0000-4000-a000-000000000003'
const CATALOG_ID = '00000000-0000-4000-a000-000000000004'
const NOW = new Date('2026-12-01T00:00:00Z')

const PUBLIC_AUTHOR = { id: AUTHOR_ID, name: 'Author', profileImage: null }
const ACTIVE_BAN = { id: CATALOG_ID, reason: 'private-ban-reason', bannedAt: NOW, expiresAt: null }

const USER_RECORD = {
  ...PUBLIC_AUTHOR,
  clerkId: 'private-clerk-id',
  email: 'private@example.com',
  bio: 'Bio',
  role: Role.USER,
  trustScore: 1,
  lastActiveAt: NOW,
  createdAt: NOW,
  showNsfw: true,
  defaultToUserDevices: true,
  notifyOnNewListings: true,
  lastUsedDeviceId: CATALOG_ID,
}
const USER_RELATIONS = { userBans: [ACTIVE_BAN], verifiedDeveloperFor: [] }

type Selection = Record<string, unknown>

// Returns the fields Prisma would load for a user relation, so a wider query widens the response.
function loadUser(relation: unknown): Selection {
  if (relation === true) return { ...USER_RECORD }
  const args = relation as { select?: Selection; include?: Selection }
  const fields = Object.entries({ ...USER_RECORD, ...USER_RELATIONS })
  const selected = Object.fromEntries(
    fields.filter(([key]) => (args.select ?? args.include)?.[key]),
  )
  return args.select ? selected : { ...USER_RECORD, ...selected }
}

function loadReport(args: { select?: Selection; include?: Selection }) {
  const hardware = { id: CATALOG_ID, modelName: 'Model', brand: { name: 'Brand' } }
  return {
    id: REPORT_ID,
    authorId: AUTHOR_ID,
    gameId: CATALOG_ID,
    deviceId: CATALOG_ID,
    cpuId: CATALOG_ID,
    gpuId: null,
    emulatorId: CATALOG_ID,
    status: ApprovalStatus.APPROVED,
    os: PcOs.LINUX,
    osVersion: 'Version',
    memorySize: 16,
    notes: null,
    createdAt: NOW,
    upvoteCount: 1,
    downvoteCount: 0,
    voteCount: 1,
    game: {
      id: CATALOG_ID,
      title: 'Game',
      imageUrl: null,
      system: { id: CATALOG_ID, name: 'System' },
    },
    device: hardware,
    cpu: hardware,
    gpu: null,
    emulator: { id: CATALOG_ID, name: 'Emulator', logo: null },
    performance: { id: 1, label: 'Perfect', rank: 1 },
    customFieldValues: [],
    developerVerifications: [],
    _count: { comments: 0, votes: 1 },
    author: loadUser((args.select ?? args.include)?.author),
  }
}

const db = vi.hoisted(() => {
  const reports = () => ({
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
  })
  return {
    listing: reports(),
    pcListing: reports(),
    vote: { findMany: vi.fn(), findUnique: vi.fn() },
    pcListingVote: { findMany: vi.fn(), findUnique: vi.fn() },
    verifiedDeveloper: { findMany: vi.fn(), findFirst: vi.fn() },
    listingDeveloperVerification: { findMany: vi.fn() },
    userBan: { findMany: vi.fn() },
    userBlock: { findMany: vi.fn() },
  }
})
vi.mock('@/server/db', () => ({ prisma: db }))

function context(viewer?: { id: string; role: Role }) {
  const user = viewer && {
    ...viewer,
    name: 'Viewer',
    email: 'viewer@example.com',
    permissions: [],
    showNsfw: false,
  }
  return {
    prisma,
    headers: new Headers(),
    session: user ? { user } : null,
    viewerId: viewer?.id ?? null,
    apiKey: null,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  for (const table of [db.listing, db.pcListing]) {
    table.findMany.mockImplementation(async (args) => [loadReport(args)])
    table.findFirst.mockImplementation(async (args) => loadReport(args))
    table.findUnique.mockImplementation(async (args) => loadReport(args))
    table.count.mockResolvedValue(1)
  }
  for (const table of [
    db.vote,
    db.pcListingVote,
    db.verifiedDeveloper,
    db.listingDeveloperVerification,
    db.userBlock,
  ]) {
    table.findMany.mockResolvedValue([])
  }
  db.userBan.findMany.mockResolvedValue([{ ...ACTIVE_BAN, userId: AUTHOR_ID }])
})

async function webPcAuthor(viewer?: { id: string; role: Role }) {
  const page = await pcRouter.createCaller(context(viewer)).get({})
  return page.pcListings[0]?.author
}

async function webHandheldAuthor(viewer?: { id: string; role: Role }) {
  const page = await handheldRouter.createCaller(context(viewer)).get({})
  return page.listings[0]?.author
}

const id = { id: REPORT_ID }

describe('report authors in public responses', () => {
  it.each([
    ['web Handheld Report list', () => webHandheldAuthor()],
    ['web PC Report list', () => webPcAuthor()],
    ['web PC Report details', async () => (await pcRouter.createCaller(context()).byId(id)).author],
    [
      'mobile Handheld Report list',
      async () => (await mobileListingsRouter.createCaller(context()).get({})).listings[0]?.author,
    ],
    [
      'mobile PC Report details',
      async () => (await mobilePcListingsRouter.createCaller(context()).byId(id)).author,
    ],
    [
      'mobile PC Report list',
      async () =>
        (await mobilePcListingsRouter.createCaller(context()).get({})).listings[0]?.author,
    ],
  ])('%s has only the public fields', async (_response, author) => {
    expect(await author()).toEqual(PUBLIC_AUTHOR)
  })

  it.each([
    ['web', () => handheldRouter.createCaller(context()).byId(id)],
    ['mobile', () => mobileListingsRouter.createCaller(context()).byId(id)],
  ])('%s Handheld Report details add only developer verification', async (_client, report) => {
    expect((await report())?.author).toEqual({ ...PUBLIC_AUTHOR, verifiedDeveloperFor: [] })
  })

  it('keeps the edit form to the public fields, also for the author', async () => {
    const caller = pcRouter.createCaller(context({ id: AUTHOR_ID, role: Role.USER }))
    expect((await caller.getForUserEdit(id)).author).toEqual(PUBLIC_AUTHOR)
  })

  it.each([
    ['Handheld', webHandheldAuthor],
    ['PC', webPcAuthor],
  ])('shows active bans on the %s Report list to moderators only', async (_type, author) => {
    expect(await author({ id: VIEWER_ID, role: Role.USER })).toEqual(PUBLIC_AUTHOR)
    expect(await author({ id: VIEWER_ID, role: Role.MODERATOR })).toEqual({
      ...PUBLIC_AUTHOR,
      userBans: [expect.objectContaining({ id: ACTIVE_BAN.id })],
    })
  })
})

describe('report queries', () => {
  // Loads the trust score to calculate a compatibility score; the report itself is not returned.
  const { forCompatibilityScoring: _scoring, ...responseQueries } = ListingsRepository.includes
  const queries = [
    ...Object.entries(responseQueries).map(([name, query]) => ({
      name: `Handheld ${name}`,
      query,
    })),
    ...Object.entries(PcListingsRepository.includes).map(([name, query]) => ({
      name: `PC ${name}`,
      query,
    })),
    { name: 'PC admin', query: pcListingAdminInclude },
  ]

  it.each(queries)('$name never loads private account fields', ({ query }) => {
    const relations: Selection = query
    for (const relation of ['author', 'processedByUser']) {
      if (!relations[relation]) continue
      const loaded = loadUser(relations[relation])
      for (const field of ['email', 'clerkId', 'trustScore', 'lastActiveAt', 'showNsfw']) {
        expect(loaded).not.toHaveProperty(field)
      }
    }
  })
})
