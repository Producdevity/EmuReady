import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('mobile-viewer-state')
const db = fixtures.db

function viewerContext(user: User | null) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user?.id ?? null,
    session: user
      ? {
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            permissions: [],
            showNsfw: false,
          },
        }
      : null,
  }
}

let viewer: User
let blocked: User
let gameId: string
let handheldId: string
let pcId: string
let blockedPcId: string

beforeAll(async () => {
  const author = await fixtures.createUser()
  viewer = await fixtures.createUser()
  blocked = await fixtures.createUser()
  const catalog = await fixtures.createReportCatalog()
  const game = await fixtures.createGame()
  const device = await fixtures.createDevice()
  const cpu = await fixtures.createCpu()
  gameId = game.id

  handheldId = (
    await fixtures.createListing(catalog, { gameId, deviceId: device.id }, { authorId: author.id })
  ).id
  pcId = (
    await fixtures.createPcListing(catalog, { gameId, cpuId: cpu.id }, { authorId: author.id })
  ).id
  blockedPcId = (
    await fixtures.createPcListing(catalog, { gameId, cpuId: cpu.id }, { authorId: blocked.id })
  ).id

  await db.verifiedDeveloper.create({
    data: { userId: author.id, emulatorId: catalog.emulator.id },
  })
  await db.vote.create({ data: { userId: viewer.id, listingId: handheldId, value: true } })
  await db.pcListingVote.create({ data: { userId: viewer.id, pcListingId: pcId, value: false } })
  await db.userBlock.create({ data: { blockerId: viewer.id, blockedId: blocked.id } })
})

afterAll(async () => {
  await db.userBlock.deleteMany({ where: { blockerId: viewer.id } })
  await fixtures.cleanup()
})

async function handheldViewerState(user: User | null) {
  const caller = mobileListingsRouter.createCaller(viewerContext(user))
  const list = await caller.get({ gameIds: [gameId] })
  const detail = await caller.byId({ id: handheldId })
  const item = list.listings.find((listing) => listing.id === handheldId)
  return {
    list: { userVote: item?.userVote, isVerifiedDeveloper: item?.isVerifiedDeveloper },
    detail: { userVote: detail.userVote, isVerifiedDeveloper: detail.isVerifiedDeveloper },
  }
}

async function pcViewerState(user: User | null) {
  const caller = mobilePcListingsRouter.createCaller(viewerContext(user))
  const list = await caller.get({ gameId })
  const detail = await caller.byId({ id: pcId })
  const item = list.listings.find((listing) => listing.id === pcId)
  return {
    list: { userVote: item?.userVote, isVerifiedDeveloper: item?.isVerifiedDeveloper },
    detail: { userVote: detail.userVote, isVerifiedDeveloper: detail.isVerifiedDeveloper },
  }
}

describe('viewer state in the app report lists and details', () => {
  it('returns the viewer vote and the verified developer badge for both report kinds', async () => {
    expect(await handheldViewerState(viewer)).toEqual({
      list: { userVote: true, isVerifiedDeveloper: true },
      detail: { userVote: true, isVerifiedDeveloper: true },
    })
    expect(await pcViewerState(viewer)).toEqual({
      list: { userVote: false, isVerifiedDeveloper: true },
      detail: { userVote: false, isVerifiedDeveloper: true },
    })
  })

  it('returns no vote for signed-out readers', async () => {
    expect(await handheldViewerState(null)).toEqual({
      list: { userVote: null, isVerifiedDeveloper: true },
      detail: { userVote: null, isVerifiedDeveloper: true },
    })
    expect(await pcViewerState(null)).toEqual({
      list: { userVote: null, isVerifiedDeveloper: true },
      detail: { userVote: null, isVerifiedDeveloper: true },
    })
  })

  it('leaves out PC Reports by authors the viewer blocked', async () => {
    const signedIn = await mobilePcListingsRouter
      .createCaller(viewerContext(viewer))
      .get({ gameId })
    const signedOut = await mobilePcListingsRouter.createCaller(viewerContext(null)).get({ gameId })

    expect(signedIn.listings.map((listing) => listing.id)).toEqual([pcId])
    expect(signedOut.listings.map((listing) => listing.id).sort()).toEqual(
      [pcId, blockedPcId].sort(),
    )
    expect(signedOut.pagination.total).toBe(2)
  })
})
