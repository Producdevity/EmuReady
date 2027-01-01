import { randomUUID } from 'node:crypto'
import { createPrismaClient } from '@/server/prisma-client'
import { ApprovalStatus } from '@orm'
import { test, expect } from './fixtures'
import { withContext } from './helpers/data-factory'
import { expectEveryRowToMatch } from './helpers/rows'
import { GamesPage } from './pages/GamesPage'
import { ListingsPage } from './pages/ListingsPage'

const AUTHOR_EMAIL = 'author@emuready.com'

/** Pending reports are in Profile for their authors and in Admin for moderators. */
const VIEWERS = [
  { viewer: 'visitors', storageState: undefined, email: 'user@emuready.com' },
  {
    viewer: 'the author of a pending one',
    storageState: 'tests/.auth/user.json',
    email: 'user@emuready.com',
  },
  {
    viewer: 'people who may approve reports',
    storageState: 'tests/.auth/super_admin.json',
    email: 'superadmin@emuready.com',
  },
]

async function createReports(viewerEmail: string) {
  const prisma = createPrismaClient()
  const searchTerm = `search${randomUUID().replaceAll('-', '')}`

  try {
    const first = { select: { id: true }, orderBy: { id: 'asc' } } as const
    const game = await prisma.game.findFirstOrThrow({
      where: { status: ApprovalStatus.APPROVED, isErotic: false },
      select: { id: true, systemId: true },
    })
    const emulator = await prisma.emulator.findFirstOrThrow({
      where: { systems: { some: { id: game.systemId } } },
      select: { id: true },
    })
    const device = await prisma.device.findFirstOrThrow(first)
    const performance = await prisma.performanceScale.findFirstOrThrow({ select: { id: true } })

    const createReport = (email: string, status: ApprovalStatus, notes: string) =>
      prisma.listing.create({
        data: {
          game: { connect: { id: game.id } },
          device: { connect: { id: device.id } },
          emulator: { connect: { id: emulator.id } },
          performance: { connect: { id: performance.id } },
          author: { connect: { email } },
          status,
          processedAt: status === ApprovalStatus.APPROVED ? new Date() : null,
          notes,
        },
        select: { id: true },
      })

    const [approved, ...others] = await prisma.$transaction([
      createReport(AUTHOR_EMAIL, ApprovalStatus.APPROVED, searchTerm),
      createReport(AUTHOR_EMAIL, ApprovalStatus.APPROVED, `other${randomUUID()}`),
      createReport(AUTHOR_EMAIL, ApprovalStatus.PENDING, searchTerm),
      createReport(viewerEmail, ApprovalStatus.PENDING, searchTerm),
    ])
    return { searchTerm, approvedId: approved.id, ids: [approved, ...others].map(({ id }) => id) }
  } finally {
    await prisma.$disconnect()
  }
}

async function deleteReports(ids: string[]) {
  const prisma = createPrismaClient()
  try {
    await prisma.listing.deleteMany({ where: { id: { in: ids } } })
  } finally {
    await prisma.$disconnect()
  }
}

test.describe('Search among the reports', () => {
  for (const { viewer, storageState, email } of VIEWERS) {
    test(`finds only approved reports for ${viewer}`, async ({ browser }) => {
      const reports = await createReports(email)

      try {
        await withContext(browser, storageState, async (page) => {
          const { listingItems } = new ListingsPage(page)
          // An address with a search never gets the saved devices of the account.
          await page.goto(`/listings?search=${reports.searchTerm}`)

          await expect(listingItems).toHaveCount(1)
          await expect(
            listingItems.locator(`a[href="/listings/${reports.approvedId}"]`).first(),
          ).toBeVisible()
        })
      } finally {
        await deleteReports(reports.ids)
      }
    })
  }
})

test('the games page shows the results of the last search', async ({ page }) => {
  const gamesPage = new GamesPage(page)
  await gamesPage.goto()

  await gamesPage.searchGames('Pokemon')
  await gamesPage.searchGames('Mario')
  await gamesPage.searchGames('Zelda')

  await expect(gamesPage.searchInput).toHaveValue('Zelda')
  await expectEveryRowToMatch(gamesPage.gameItems, /zelda/i)
})
