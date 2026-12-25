import { test, expect } from './fixtures'
import { getPicker, openPicker } from './helpers/pickers'

test.describe('Handheld Listing Creation Form', () => {
  test.use({ storageState: 'tests/.auth/user.json' })

  test.beforeEach(async ({ page }) => {
    await page.goto('/listings/new', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Add report' })).toBeVisible()
  })

  test('should have game search autocomplete and add-game link', async ({ page }) => {
    await expect(getPicker(page, 'Game')).toBeVisible()

    const addGameLink = page.getByRole('link', { name: 'Add a game', exact: true })
    await expect(addGameLink).toBeVisible()
    await expect(addGameLink).toHaveAttribute('href', /\/games\/new/)
  })

  test('asks for a game before it lists emulators', async ({ page }) => {
    const surface = await openPicker(page, 'Emulator')
    await expect(surface.getByText('Choose a game first.')).toBeVisible()
  })

  test('says when the settings of the emulator appear', async ({ page }) => {
    await expect(page.getByText('Choose an emulator to see its settings.')).toBeVisible()
  })
})

test.describe('PC Listing Creation Form', () => {
  test.use({ storageState: 'tests/.auth/user.json' })

  test('should display PC listing form with game search', async ({ page }) => {
    await page.goto('/pc-listings/new', { waitUntil: 'domcontentloaded' })

    const heading = page.getByRole('heading', { level: 1 })
    await expect(heading).toBeVisible()

    await expect(getPicker(page, 'Game')).toBeVisible()
  })
})
