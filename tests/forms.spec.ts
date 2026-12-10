import { test, expect } from './fixtures'
import { chooseOption, getPicker, openPicker, searchPicker } from './helpers/pickers'
import { GameFormPage } from './pages/GameFormPage'
import { GamesPage } from './pages/GamesPage'
import { ListingsPage } from './pages/ListingsPage'

test.describe('Game Form - Authentication Required', () => {
  test('should redirect unauthenticated users away from game form', async ({ page }) => {
    await page.goto('/games/new', { waitUntil: 'domcontentloaded' })

    const signInIndicator = page
      .getByRole('button', { name: /sign in/i })
      .or(page.getByText(/sign in|log in|authentication required|please sign/i))
    await expect(signInIndicator.first()).toBeVisible()
  })
})

test.describe('Game Form - Authenticated Admin', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })

  test('should display game form with title, system, and submit', async ({ page }) => {
    const gameForm = new GameFormPage(page)
    await gameForm.goto()

    await expect(gameForm.form).toBeVisible()
    await expect(gameForm.titleInput).toBeVisible()
    await expect(gameForm.systemSelect).toBeVisible()
    await expect(gameForm.submitButton).toBeVisible()
  })

  test('should show validation errors on empty submit', async ({ page }) => {
    const gameForm = new GameFormPage(page)
    await gameForm.goto()

    await expect(gameForm.form).toBeVisible()
    await gameForm.submitForm()

    await expect(gameForm.errorMessages.first()).toBeVisible()
  })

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
      await expect(page.getByRole('link', { name: 'Add a Game', exact: true })).toHaveCount(0)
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

test.describe('Listing Form - Authentication Required', () => {
  test('should require authentication to access listing form', async ({ page }) => {
    await page.goto('/listings/new', { waitUntil: 'domcontentloaded' })

    const signInIndicator = page
      .getByText(/you need to be logged in|please sign in|sign in required/i)
      .or(page.locator('main').getByRole('button', { name: /sign in/i }))
    await expect(signInIndicator.first()).toBeVisible()
  })
})

test.describe('Listing Form - Authenticated User', () => {
  test.use({ storageState: 'tests/.auth/user.json' })

  test.beforeEach(async ({ page }) => {
    await page.goto('/listings/new', { waitUntil: 'domcontentloaded' })
    await expect(
      page.getByRole('heading', { name: /create.*handheld.*compatibility.*report/i }),
    ).toBeVisible()
  })

  test('should display listing form fields', async ({ page }) => {
    await expect(getPicker(page, 'Game')).toBeVisible()
    await expect(getPicker(page, 'Device')).toBeVisible()
    await expect(page.getByRole('button', { name: /create compatibility report/i })).toBeVisible()
  })

  test('should show validation errors on empty submit', async ({ page }) => {
    const submitBtn = page.getByRole('button', { name: /create compatibility report/i })
    await submitBtn.click()

    const errorIndicator = page
      .locator('.error, [role="alert"], .text-red-500, .text-destructive')
      .first()
    await expect(errorIndicator).toBeVisible()
  })

  test('should show the selected game and change it', async ({ page }) => {
    await chooseOption(page, 'Game', 'Mario Kart 8 Deluxe')
    await expect(page.getByText('Mario Kart 8 Deluxe')).toBeVisible()
    await expect(getPicker(page, 'Game')).toHaveCount(0)

    await page.getByRole('button', { name: 'Change game' }).click()
    await expect(getPicker(page, 'Game')).toBeFocused()
  })

  test('should search devices and choose one with the keyboard', async ({ page }) => {
    const surface = await openPicker(page, 'Device')
    await searchPicker(surface, 'ROG')
    await page.keyboard.press('Enter')
    await expect(surface).toBeHidden()
    await expect(page.getByRole('button', { name: 'Change device' })).toBeFocused()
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
    await expect.poll(getGap).toBe(4)
    for (const distance of [60, 60, -90]) {
      await page.evaluate((top) => window.scrollBy({ top }), distance)
      await expect.poll(getGap).toBe(4)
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
    await expect.poll(async () => (await surface.boundingBox())?.y).toBe(4)

    const isHeaderOnTop = await surface.evaluate((list) => {
      const { left, width, top } = list.getBoundingClientRect()
      return Boolean(document.elementFromPoint(left + width / 2, top + 20)?.closest('nav'))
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
    await expect(
      page.getByRole('heading', { name: /create.*handheld.*compatibility.*report/i }),
    ).toBeVisible()
  })

  test('should handle browser back navigation from form', async ({ page }) => {
    const gamesPage = new GamesPage(page)

    await gamesPage.goto()
    const gamesUrl = page.url()

    await page.goto('/listings/new', { waitUntil: 'domcontentloaded' })
    await page.goBack()

    await expect(page).toHaveURL(gamesUrl)
    await gamesPage.verifyPageLoaded()
  })
})
