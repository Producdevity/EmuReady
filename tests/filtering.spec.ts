import { test, expect } from './fixtures'
import {
  chooseFilterOption,
  closeFilterPanel,
  getFilterRow,
  openFilterPanel,
} from './helpers/filters'
import { GamesPage } from './pages/GamesPage'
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

  test('filters by emulator', async ({ page }) => {
    const listingsPage = await openReports(page)
    const name = await listingsPage.getFirstListingCell('Emulator')

    const panel = await openFilterPanel(page, 'Emulator')
    await chooseFilterOption(panel, name)

    await expect(page).toHaveURL(/[?&]emulatorIds=/)
    await closeFilterPanel(panel)
    await listingsPage.expectColumn('Emulator', name)
  })

  test('filters by one device, which then needs no column', async ({ page }) => {
    const listingsPage = await openReports(page)
    const name = await listingsPage.getFirstListingCell('Device')

    const panel = await openFilterPanel(page, 'Device or chip')
    await chooseFilterOption(panel, name)

    await expect(page).toHaveURL(/[?&]deviceIds=/)
    await closeFilterPanel(panel)
    await expect(getFilterRow(page, 'Device or chip')).toContainText(name)
    await expect(page.getByRole('columnheader', { name: 'Device' })).toBeHidden()
  })

  test('opens a filter over the column and leaves the games where they are', async ({ page }) => {
    await page.goto('/games')
    const game = new GamesPage(page).gameItems.first()
    await expect(game).toBeVisible()
    const before = await game.boundingBox()

    const panel = await openFilterPanel(page, 'System')

    await expect(getFilterRow(page, 'System')).toBeHidden()
    expect(await game.boundingBox()).toEqual(before)
    await closeFilterPanel(panel)
    await expect(getFilterRow(page, 'System')).toBeFocused()
  })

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
