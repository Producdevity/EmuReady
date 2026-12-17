import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { ApprovalStatus, PcOs, Role } from '@orm'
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

type Fields = Record<string, boolean | RelationQuery | undefined>
type RelationQuery = { select?: Fields; include?: Fields }

function authorLoadedBy(query: boolean | RelationQuery | undefined) {
  if (!query) return undefined
  if (query === true) return { ...USER_RECORD }
  const requested = query.select ?? query.include ?? {}
  const selected = Object.fromEntries(
    Object.entries({ ...USER_RECORD, ...USER_RELATIONS }).filter(([key]) => requested[key]),
  )
  return query.select ? selected : { ...USER_RECORD, ...selected }
}

function reportLoadedBy(query: RelationQuery) {
  const hardware = { id: CATALOG_ID, modelName: 'Model', brand: { id: CATALOG_ID, name: 'Brand' } }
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
    performanceId: 1,
    notes: null,
    createdAt: NOW,
    updatedAt: NOW,
    upvoteCount: 1,
    downvoteCount: 0,
    voteCount: 1,
    game: {
      id: CATALOG_ID,
      title: 'Game',
      imageUrl: null,
      boxartUrl: null,
      bannerUrl: null,
      system: { id: CATALOG_ID, name: 'System', key: 'system' },
    },
    device: { ...hardware, soc: null },
    cpu: hardware,
    gpu: null,
    emulator: { id: CATALOG_ID, name: 'Emulator', logo: null, customFieldDefinitions: [] },
    performance: { id: 1, label: 'Perfect', rank: 1, description: null },
    customFieldValues: [],
    developerVerifications: [],
    _count: { comments: 0, votes: 1 },
    author: authorLoadedBy((query.select ?? query.include)?.author),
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
    table.findMany.mockImplementation(async (args) => [reportLoadedBy(args)])
    table.findFirst.mockImplementation(async (args) => reportLoadedBy(args))
    table.findUnique.mockImplementation(async (args) => reportLoadedBy(args))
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
  ])('%s Handheld Report details have only the public fields', async (_client, report) => {
    expect((await report()).author).toEqual(PUBLIC_AUTHOR)
  })

  it('keeps private author fields out of the edit form, also for the author', async () => {
    const caller = pcRouter.createCaller(context({ id: AUTHOR_ID, role: Role.USER }))
    expect(JSON.stringify(await caller.getForUserEdit(id))).not.toContain('private')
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
