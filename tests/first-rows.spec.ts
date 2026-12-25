import storageKeys from '@/data/storageKeys'
import { test, expect } from './fixtures'
import { GamesPage } from './pages/GamesPage'
import type { Page } from '@playwright/test'

const DEVICE = { id: '00000000-0000-4000-a000-000000000001', name: 'Test Device' }

/** Shows the page as the HTML makes it, before its scripts run. */
async function openWithoutScripts(page: Page) {
  await page.route('**/_next/static/**/*.js', (route) => route.abort())
  await page.goto('/games')
  await expect(page.locator('main [data-item]').first()).toBeAttached()
}

test.describe('The first rows come with the page', () => {
  test('shows games before the scripts run', async ({ page }) => {
    await openWithoutScripts(page)

    await expect(new GamesPage(page).gameItems.first()).toBeVisible()
  })

  test('does not ask for the same games again', async ({ page }) => {
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))
    await page.goto('/games')
    await expect(page.getByRole('radio', { name: /^Handheld [\d,]+/ })).toBeVisible()

    expect(requests.filter((url) => url.includes('reportBrowse.summary'))).not.toHaveLength(0)
    expect(requests.filter((url) => url.includes('reportBrowse.games'))).toHaveLength(0)
  })

  test('hides the games for everyone from someone with a saved device', async ({ page }) => {
    await page.addInitScript(
      ([key, value]) => localStorage.setItem(key, value),
      [storageKeys.reportFilters.myDevices, JSON.stringify([DEVICE])],
    )
    await openWithoutScripts(page)

    await expect(page.getByRole('heading', { name: 'Games', exact: true })).toBeVisible()
    await expect(new GamesPage(page).gameItems.first()).toBeHidden()
  })
})
