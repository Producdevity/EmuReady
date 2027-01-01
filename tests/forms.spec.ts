import { test, expect } from './fixtures'
import { getPicker, openPicker, searchPicker } from './helpers/pickers'
import { GameFormPage } from './pages/GameFormPage'
import { GamesPage } from './pages/GamesPage'
import { ListingsPage } from './pages/ListingsPage'

test.describe('Game Form - Authenticated Admin', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })

  test('should navigate to game form from games page', async ({ page }) => {
    const gamesPage = new GamesPage(page)
    const gameForm = new GameFormPage(page)
    const requestHeld = Promise.withResolvers<void>()
    const releaseResponse = Promise.withResolvers<void>()
    await page.route(
      (url) => url.pathname.includes('/api/trpc/') && url.pathname.includes('users.me'),
      async (route) => {
        const response = await route.fetch()
        requestHeld.resolve()
        await releaseResponse.promise
        await route.fulfill({ response })
      },
    )

    try {
      await gamesPage.goto()
      await requestHeld.promise
      await expect(gamesPage.pageHeading).toBeVisible()
      await expect(gamesPage.addGameButton).toHaveCount(0)
      releaseResponse.resolve()

      await expect(gamesPage.addGameButton).toBeVisible()
      await gamesPage.clickAddGame()

      await expect(gameForm.form).toBeVisible()
      await expect(gameForm.titleInput).toBeVisible()
    } finally {
      releaseResponse.resolve()
      await page.unrouteAll({ behavior: 'wait' })
    }
  })
})

test.describe('Listing Form - Authenticated User', () => {
  test.use({ storageState: 'tests/.auth/user.json' })

  test.beforeEach(async ({ page }) => {
    await page.goto('/listings/new', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Add report' })).toBeVisible()
  })

  test('should keep the option list attached to the field while the page scrolls', async ({
    page,
  }) => {
    const surface = await openPicker(page, 'Device')
    const getGap = async () => {
      const field = await getPicker(page, 'Device').boundingBox()
      const list = await surface.boundingBox()
      if (!field || !list) throw new Error('Expected the field and its list to be visible')
      const isBelow = list.y > field.y
      return Math.round(
        isBelow ? list.y - (field.y + field.height) : field.y - list.y - list.height,
      )
    }
    await expect.poll(getGap).toBe(8)
    for (const distance of [60, 60, -90]) {
      await page.evaluate((top) => window.scrollBy({ top }), distance)
      await expect.poll(getGap).toBe(8)
    }
  })

  test('should scroll the open list under the site header and keep the typed search', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 500 })
    const surface = await openPicker(page, 'Device')
    await searchPicker(surface, 'ROG')

    await getPicker(page, 'Device').evaluate((field) => {
      window.scrollBy({ top: field.getBoundingClientRect().bottom })
    })
    await expect.poll(async () => (await surface.boundingBox())?.y).toBe(8)

    const isHeaderOnTop = await surface.evaluate((list) => {
      const { left, width, top } = list.getBoundingClientRect()
      return Boolean(document.elementFromPoint(left + width / 2, top + 20)?.closest('header'))
    })
    expect(isHeaderOnTop).toBe(true)

    await expect(surface.getByRole('combobox')).toBeFocused()
    await expect(surface.getByRole('combobox')).toHaveValue('ROG')
  })
})

test.describe('Listing Form - Navigation', () => {
  test.use({ storageState: 'tests/.auth/user.json' })

  test('should navigate to listing form from listings page', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()

    await expect(listingsPage.addReportButton).toBeVisible()

    await listingsPage.addReportButton.click()
    await expect(page.getByRole('heading', { name: 'Add report' })).toBeVisible()
  })
})
