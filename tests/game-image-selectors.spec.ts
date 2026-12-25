import { randomUUID } from 'node:crypto'
import { type Locator, type Page } from '@playwright/test'
import { createPrismaClient } from '@/server/prisma-client'
import { ApprovalStatus } from '@orm'
import { test, expect } from './fixtures'
import { registerCookieConsent } from './helpers/cookie-consent'
import { registerExternalServiceMocks } from './helpers/external-services'

const ORIGINAL_COVER_URL =
  'https://media.rawg.io/media/games/5c0/5c0dd63002cb23f804aab327d40ef119.jpg'
const STEAM_COVER_URL =
  'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/header.jpg?t=1745363004'
const ARBITRARY_BOXART_URL = 'https://example.com/e2e-boxart.jpg'
const GOG_BANNER_URL =
  'https://images.gog-statics.com/c75e674590b8947542c809924df30bbef2190341163dd08668e243c266be70c5_product_card_v2_mobile_slider_639.jpg'

type GameFixture = {
  id: string
  title: string
}

async function createGameFixture(): Promise<GameFixture> {
  const prisma = createPrismaClient()

  try {
    const system = await prisma.system.findFirst({ select: { id: true } })
    if (!system) throw new Error('Expected at least one system for game image selector E2E')

    const superAdmin = await prisma.user.findUnique({
      where: { email: 'superadmin@emuready.com' },
      select: { id: true },
    })
    if (!superAdmin) throw new Error('Expected seeded super admin user for image selector E2E')

    const title = `E2E Image Selector ${randomUUID()}`
    const game = await prisma.game.create({
      data: {
        title,
        systemId: system.id,
        imageUrl: ORIGINAL_COVER_URL,
        boxartUrl: null,
        bannerUrl: null,
        status: ApprovalStatus.APPROVED,
        submittedBy: superAdmin.id,
        submittedAt: new Date(),
        approvedBy: superAdmin.id,
        approvedAt: new Date(),
      },
      select: { id: true, title: true },
    })

    return game
  } finally {
    await prisma.$disconnect()
  }
}

async function deleteGameFixture(gameId: string): Promise<void> {
  const prisma = createPrismaClient()

  try {
    await prisma.game.deleteMany({ where: { id: gameId } })
  } finally {
    await prisma.$disconnect()
  }
}

async function getGameImageValues(gameId: string) {
  const prisma = createPrismaClient()

  try {
    const game = await prisma.game.findUnique({
      where: { id: gameId },
      select: {
        imageUrl: true,
        boxartUrl: true,
        bannerUrl: true,
      },
    })
    if (!game) throw new Error(`Expected E2E game to exist: ${gameId}`)

    return game
  } finally {
    await prisma.$disconnect()
  }
}

async function withGameFixture(run: (game: GameFixture) => Promise<void>): Promise<void> {
  const game = await createGameFixture()

  try {
    await run(game)
  } finally {
    await deleteGameFixture(game.id)
  }
}

type ImageName = 'Cover' | 'Box art' | 'Banner'

function imageInput(page: Page, name: ImageName): Locator {
  return page.getByRole('textbox', { name: `${name} address`, exact: true })
}

async function openImage(page: Page, name: ImageName): Promise<Locator> {
  await page
    .getByRole('radiogroup', { name: 'Image to edit' })
    .getByRole('radio', { name, exact: true })
    .click()
  return imageInput(page, name)
}

async function openEditDialog(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'More for this game' }).click()
  await page.getByRole('button', { name: 'Edit game' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit game' })
  await expect(dialog).toBeVisible()
  return dialog
}

test.describe('Game image selectors', () => {
  test.describe('admin edit form', () => {
    test.use({ storageState: 'tests/.auth/super_admin.json' })

    test('validates, saves, and clears cover, boxart, and banner image URLs', async ({ page }) => {
      await withGameFixture(async (game) => {
        await page.goto(`/admin/games/${game.id}`, { waitUntil: 'domcontentloaded' })
        await expect(page.getByRole('heading', { level: 1, name: game.title })).toBeVisible()
        const save = page.getByRole('button', { name: 'Save changes' })

        await expect(await openImage(page, 'Cover')).toHaveValue(ORIGINAL_COVER_URL)

        await imageInput(page, 'Cover').fill('http://example.com/not-allowed.jpg')
        await expect(page.getByText('Image URL must use HTTPS.')).toBeVisible()

        await imageInput(page, 'Cover').fill(STEAM_COVER_URL)
        await (await openImage(page, 'Box art')).fill(ARBITRARY_BOXART_URL)
        await (await openImage(page, 'Banner')).fill(GOG_BANNER_URL)
        await expect(page.getByText('3 changes')).toBeVisible()
        await save.click()

        await expect
          .poll(() => getGameImageValues(game.id))
          .toEqual({
            imageUrl: STEAM_COVER_URL,
            boxartUrl: ARBITRARY_BOXART_URL,
            bannerUrl: GOG_BANNER_URL,
          })

        await page.reload({ waitUntil: 'domcontentloaded' })
        await expect(await openImage(page, 'Cover')).toHaveValue(STEAM_COVER_URL)
        await expect(await openImage(page, 'Box art')).toHaveValue(ARBITRARY_BOXART_URL)
        await imageInput(page, 'Box art').clear()
        await expect(await openImage(page, 'Banner')).toHaveValue(GOG_BANNER_URL)
        await imageInput(page, 'Banner').clear()
        await save.click()

        await expect
          .poll(() => getGameImageValues(game.id))
          .toEqual({
            imageUrl: STEAM_COVER_URL,
            boxartUrl: null,
            bannerUrl: null,
          })
      })
    })
  })

  test.describe('public game image editor access', () => {
    test('hides privileged image editing from regular users', async ({ browser }) => {
      await withGameFixture(async (game) => {
        const context = await browser.newContext({ storageState: 'tests/.auth/user.json' })
        await registerCookieConsent(context)
        const page = await context.newPage()
        await registerExternalServiceMocks(page)

        try {
          await page.goto(`/games/${game.id}`, { waitUntil: 'domcontentloaded' })
          await expect(page.getByRole('heading', { name: game.title })).toBeVisible()
          await expect(page.getByRole('button', { name: 'More for this game' })).toHaveCount(0)
          await expect(page.getByText(ORIGINAL_COVER_URL)).toHaveCount(0)
        } finally {
          await context.close()
        }
      })
    })

    test('shows the address and every image service to moderators', async ({ browser }) => {
      await withGameFixture(async (game) => {
        const context = await browser.newContext({ storageState: 'tests/.auth/moderator.json' })
        await registerCookieConsent(context)
        const page = await context.newPage()
        await registerExternalServiceMocks(page)

        try {
          await page.goto(`/games/${game.id}`, { waitUntil: 'domcontentloaded' })
          await expect(page.getByRole('heading', { name: game.title })).toBeVisible()

          const dialog = await openEditDialog(page)
          await expect(dialog.getByLabel('Cover address')).toHaveValue(ORIGINAL_COVER_URL)
          await dialog.getByRole('button', { name: 'Search images' }).click()

          const search = page.getByRole('dialog', { name: 'Search images: Cover' })
          await expect(search.getByRole('radio')).toHaveCount(3)
          await expect(search.getByRole('radio', { name: 'IGDB' })).toBeVisible()
        } finally {
          await context.close()
        }
      })
    })
  })

  test.describe('new game image selector access', () => {
    test.use({ storageState: 'tests/.auth/author.json' })

    test('shows authors only the image services they may use', async ({ page }) => {
      await page.goto('/games/new', { waitUntil: 'domcontentloaded' })

      await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Mario')
      await page.getByRole('button', { name: 'Search images' }).first().click()

      const search = page.getByRole('dialog', { name: 'Search images: Cover' })
      await expect(search.getByRole('radio', { name: 'TheGamesDB' })).toBeVisible()
      await expect(search.getByRole('radio', { name: 'RAWG' })).toBeVisible()
      await expect(search.getByRole('radio', { name: 'IGDB' })).toHaveCount(0)
    })
  })
})
