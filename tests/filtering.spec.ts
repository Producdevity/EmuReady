import { test, expect } from './fixtures'
import { closePicker, openPicker, searchPicker } from './helpers/pickers'
import { ListingsPage } from './pages/ListingsPage'
import type { Page } from '@playwright/test'

async function waitForListingsTableIdle(page: Page) {
  const tableBody = page.locator('table tbody').first()
  const firstRow = page.locator('table tbody tr').first()
  const noListingsMessage = page.getByText(/no listings found|no results|empty|nothing found/i)

  await expect(firstRow.or(noListingsMessage)).toBeVisible()
  if (await tableBody.isVisible()) {
    await expect(tableBody).not.toHaveClass(/opacity-50/)
  }
}

async function selectFirstFilterOption(
  page: Page,
  filterName: string,
  expectedParam: string,
  optionText?: string,
) {
  const surface = await openPicker(page, filterName)
  const option = optionText
    ? await searchPicker(surface, optionText)
    : surface.getByRole('option').first()
  await option.click()
  await expect(option).toHaveAttribute('aria-selected', 'true')
  await expect(page).toHaveURL(new RegExp(`[?&]${expectedParam}=`))
  await surface.getByRole('button', { name: 'Done' }).click()
  await expect(surface).toBeHidden()
  await waitForListingsTableIdle(page)
}

test.describe('Filtering Tests', () => {
  for (const route of ['/listings', '/pc-listings']) {
    test(`keeps page scrolling enabled after collapsing desktop filters on ${route}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto(route)
      await waitForListingsTableIdle(page)
      await page.getByRole('button', { name: 'Collapse filters', exact: true }).click()

      await expect(page.getByRole('button', { name: 'Expand filters', exact: true })).toBeVisible()
      await expect(page.locator('[aria-labelledby="mobile-filter-title"]')).toHaveCount(0)
      await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
    })
  }

  test('should close a filter dropdown with Escape', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()
    await listingsPage.verifyPageLoaded()
    await expect(listingsPage.listingItems.first()).toBeVisible()

    const surface = await openPicker(page, 'Devices')
    await expect(surface.getByRole('option').first()).toBeVisible()
    await closePicker(surface)
    await expect(listingsPage.deviceFilter).toBeFocused()
  })

  test('should display filter controls on the listings page', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()
    await listingsPage.verifyPageLoaded()

    await expect(listingsPage.deviceFilter).toBeVisible()
    await expect(listingsPage.emulatorFilter).toBeVisible()
    await expect(listingsPage.performanceFilter).toBeVisible()
    await expect(listingsPage.systemFilter).toBeVisible()
  })

  test('should show listings table with seed data', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()
    await listingsPage.verifyPageLoaded()

    await expect(listingsPage.listingItems.first()).toBeVisible()
  })

  test('should filter listings by device', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()
    await listingsPage.verifyPageLoaded()
    await expect(listingsPage.listingItems.first()).toBeVisible()

    const deviceName = await listingsPage.getFirstListingDeviceName()
    await selectFirstFilterOption(page, 'Devices', 'deviceIds', deviceName)

    await expect(page).toHaveURL(/[?&]deviceIds=/)
    await expect(listingsPage.listingItems.first().or(listingsPage.noListingsMessage)).toBeVisible()
  })

  test('should filter listings by emulator', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()
    await listingsPage.verifyPageLoaded()
    await expect(listingsPage.listingItems.first()).toBeVisible()

    await selectFirstFilterOption(page, 'Emulators', 'emulatorIds')

    await expect(page).toHaveURL(/[?&]emulatorIds=/)
    await expect(listingsPage.listingItems.first().or(listingsPage.noListingsMessage)).toBeVisible()
  })

  test('should filter listings by performance rating', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()
    await listingsPage.verifyPageLoaded()
    await expect(listingsPage.listingItems.first()).toBeVisible()

    await selectFirstFilterOption(page, 'Performance', 'performanceIds')

    await expect(page).toHaveURL(/[?&]performanceIds=/)
    await expect(listingsPage.listingItems.first().or(listingsPage.noListingsMessage)).toBeVisible()
  })

  test('should apply multiple filters and clear them', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()
    await listingsPage.verifyPageLoaded()
    await expect(listingsPage.listingItems.first()).toBeVisible()

    const deviceName = await listingsPage.getFirstListingDeviceName()
    await selectFirstFilterOption(page, 'Emulators', 'emulatorIds')
    await expect(page).toHaveURL(/[?&]emulatorIds=/)

    await selectFirstFilterOption(page, 'Devices', 'deviceIds', deviceName)
    await expect(page).toHaveURL(/[?&]deviceIds=/)

    await expect(listingsPage.clearFiltersButton).toBeVisible()
    await listingsPage.clearFiltersButton.click()

    await expect(page).not.toHaveURL(/[?&]deviceIds=/)
    await expect(page).not.toHaveURL(/[?&]emulatorIds=/)
    await expect(listingsPage.listingItems.first()).toBeVisible()
  })

  test('should update URL with filter parameters when a filter is applied', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()
    await listingsPage.verifyPageLoaded()
    await expect(listingsPage.listingItems.first()).toBeVisible()

    const deviceName = await listingsPage.getFirstListingDeviceName()
    await selectFirstFilterOption(page, 'Devices', 'deviceIds', deviceName)

    await expect(page).toHaveURL(/[?&]deviceIds=/)
  })

  test('should persist filters after navigating back from a listing detail', async ({ page }) => {
    const listingsPage = new ListingsPage(page)
    await listingsPage.goto()
    await listingsPage.verifyPageLoaded()
    await expect(listingsPage.listingItems.first()).toBeVisible()

    const deviceName = await listingsPage.getFirstListingDeviceName()
    await selectFirstFilterOption(page, 'Devices', 'deviceIds', deviceName)
    await expect(page).toHaveURL(/[?&]deviceIds=/)

    await listingsPage.clickFirstListing()
    await page.goBack()
    await listingsPage.verifyPageLoaded()

    await expect(page).toHaveURL(/[?&]deviceIds=/)
  })
})
