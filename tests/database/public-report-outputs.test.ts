import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { listingsRouter } from '@/server/api/routers/listings'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('public-report-outputs')
const signedOut = {
  prisma: fixtures.db,
  headers: new Headers(),
  apiKey: null,
  viewerId: null,
  session: null,
}

let gameId: string
let gameTitle: string
let handheldId: string
let pcId: string

beforeAll(async () => {
  const author = await fixtures.createUser()
  const commenter = await fixtures.createUser()
  const catalog = await fixtures.createReportCatalog()
  const game = await fixtures.createGame()
  gameId = game.id
  gameTitle = game.title
  const deviceId = (await fixtures.createDevice()).id
  const cpuId = (await fixtures.createCpu()).id
  handheldId = (
    await fixtures.createListing(catalog, { gameId, deviceId }, { authorId: author.id })
  ).id
  pcId = (await fixtures.createPcListing(catalog, { gameId, cpuId }, { authorId: author.id })).id
  await fixtures.createComment(handheldId, commenter.id)
  await fixtures.createPcComment(pcId, commenter.id)
})

afterAll(() => fixtures.cleanup())

// Each call runs the procedure's output schema, so a response that breaks its contract rejects.
describe('signed-out report reads match their output contracts', () => {
  const web = () => listingsRouter.createCaller(signedOut)
  const webPc = () => pcListingsRouter.createCaller(signedOut)
  const app = () => mobileListingsRouter.createCaller(signedOut)
  const appPc = () => mobilePcListingsRouter.createCaller(signedOut)

  it('web Handheld featured list and comment thread', async () => {
    const featured = await web().featured()
    expect(featured.map((report) => report.id)).toContain(handheldId)

    const thread = await web().getSortedComments({ listingId: handheldId })
    expect(thread).toMatchObject({ total: 1, hasMore: false })
  })

  it('web PC Report list, detail and comment thread', async () => {
    const page = await webPc().get({ searchTerm: gameTitle })
    expect(page.pcListings).toEqual([
      expect.objectContaining({ id: pcId, userVote: null, developerVerifications: [] }),
    ])

    const detail = await webPc().byId({ id: pcId })
    expect(detail).toMatchObject({ id: pcId, totalVotes: 0 })

    const thread = await webPc().getComments({ pcListingId: pcId })
    expect(thread).toMatchObject({ total: 1, hasMore: false })
  })

  it('app Handheld lists', async () => {
    const byGame = await app().byGame({ gameId })
    expect(byGame.listings).toEqual([
      expect.objectContaining({
        id: handheldId,
        developerVerifications: [],
        customFieldValues: [],
      }),
    ])
    await expect(app().get({ gameIds: [gameId] })).resolves.toMatchObject({
      listings: [{ id: handheldId }],
    })
    await expect(app().getListings({ gameIds: [gameId] })).resolves.toMatchObject({
      listings: [{ id: handheldId }],
    })
    await expect(app().featured()).resolves.toBeInstanceOf(Array)
  })

  it('app PC Report list and detail', async () => {
    const page = await appPc().get({ gameId })
    expect(page.listings).toEqual([
      expect.objectContaining({ id: pcId, userVote: null, isVerifiedDeveloper: false }),
    ])
    await expect(appPc().byId({ id: pcId })).resolves.toMatchObject({ id: pcId })
  })
})
