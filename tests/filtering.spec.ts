import { test, expect } from './fixtures'
import {
  chooseFilterOption,
  closeFilterPanel,
  getFilterRow,
  openFilterPanel,
} from './helpers/filters'
import { ListingsPage } from './pages/ListingsPage'
import type { Page } from '@playwright/test'

async function openReports(page: Page) {
  const listingsPage = new ListingsPage(page)
  await listingsPage.goto()
  await listingsPage.verifyPageLoaded()
  await expect(listingsPage.listingItems.first()).toBeVisible()
  return listingsPage
}

test.describe('Report filters', () => {
  test('shows every handheld filter beside the reports', async ({ page }) => {
    await openReports(page)

    for (const name of ['Device or chip', 'System', 'Emulator', 'Emulator settings']) {
      await expect(getFilterRow(page, name)).toBeVisible()
    }
    await expect(page.getByRole('slider', { name: 'Minimum rating' })).toBeVisible()
  })

  for (const { filter, column, param } of [
    { filter: 'Device or chip', column: 'Device', param: 'deviceIds' },
    { filter: 'Emulator', column: 'Emulator', param: 'emulatorIds' },
  ] as const) {
    test(`filters by ${column.toLowerCase()}`, async ({ page }) => {
      const listingsPage = await openReports(page)
      const name = await listingsPage.getFirstListingCell(column)

      const panel = await openFilterPanel(page, filter)
      await chooseFilterOption(panel, name)

      await expect(page).toHaveURL(new RegExp(`[?&]${param}=`))
      await closeFilterPanel(panel)
      await listingsPage.expectColumn(column, name)
    })
  }

  test('filters by the minimum rating with the keyboard', async ({ page }) => {
    const listingsPage = await openReports(page)

    await page.getByRole('slider', { name: 'Minimum rating' }).focus()
    await page.keyboard.press('End')

    await expect(page).toHaveURL(/[?&]minRating=1/)
    await listingsPage.expectColumn('Rating', 'Perfect')
  })

  test('returns the focus to the filter after Escape', async ({ page }) => {
    await openReports(page)

    const panel = await openFilterPanel(page, 'System')
    await page.keyboard.press('Escape')

    await expect(panel).toBeHidden()
    await expect(getFilterRow(page, 'System')).toBeFocused()
  })

  test('closes the panel with the back button', async ({ page }) => {
    await openReports(page)

    const panel = await openFilterPanel(page, 'System')
    await page.goBack()

    await expect(panel).toBeHidden()
    await expect(page).toHaveURL('/listings')
  })

  test('clears several filters at once', async ({ page }) => {
    const listingsPage = await openReports(page)
    const device = await listingsPage.getFirstListingCell('Device')
    const emulator = await listingsPage.getFirstListingCell('Emulator')

    await chooseFilterOption(await openFilterPanel(page, 'Device or chip'), device)
    await chooseFilterOption(await openFilterPanel(page, 'Emulator'), emulator)
    await expect(page).toHaveURL(/[?&]deviceIds=.*emulatorIds=/)

    await listingsPage.clearFiltersButton.click()

    await expect(page).not.toHaveURL(/deviceIds=|emulatorIds=/)
    await expect(listingsPage.listingItems.first()).toBeVisible()
  })

  test('keeps the filters after going back from a report', async ({ page }) => {
    const listingsPage = await openReports(page)
    const device = await listingsPage.getFirstListingCell('Device')
    const panel = await openFilterPanel(page, 'Device or chip')
    await chooseFilterOption(panel, device)
    await closeFilterPanel(panel)
    await listingsPage.expectColumn('Device', device)

    await listingsPage.clickFirstListing()
    await page.goBack()

    await expect(page).toHaveURL(/[?&]deviceIds=/)
    await listingsPage.expectColumn('Device', device)
  })

  test('keeps the system and the emulator between Handheld and PC', async ({ page }) => {
    const listingsPage = await openReports(page)
    const device = await listingsPage.getFirstListingCell('Device')
    const emulator = await listingsPage.getFirstListingCell('Emulator')
    await chooseFilterOption(await openFilterPanel(page, 'Device or chip'), device)
    await chooseFilterOption(await openFilterPanel(page, 'Emulator'), emulator)

    await page.getByRole('tab', { name: /^PC/ }).click()
    await expect(page).toHaveURL(/\/pc-listings\?emulatorIds=[\w-]+$/)

    await page.getByRole('tab', { name: /^Handheld/ }).click()
    await expect(page).toHaveURL(/\/listings\?deviceIds=[\w-]+&emulatorIds=[\w-]+$/)
  })
})
