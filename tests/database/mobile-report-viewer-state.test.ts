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
let gameId: string
let handheldId: string
let pcId: string

beforeAll(async () => {
  const author = await fixtures.createUser()
  viewer = await fixtures.createUser()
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

  await db.verifiedDeveloper.create({
    data: { userId: author.id, emulatorId: catalog.emulator.id },
  })
  await db.vote.create({ data: { userId: viewer.id, listingId: handheldId, value: true } })
  await db.pcListingVote.create({ data: { userId: viewer.id, pcListingId: pcId, value: false } })
})

afterAll(fixtures.cleanup)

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
})
