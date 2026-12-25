import { test, expect } from './fixtures'
import type { Locator } from '@playwright/test'

const PHONE = { width: 390, height: 844 }

/** The buttons do nothing until the page has hydrated. */
async function openDialog(button: Locator, dialog: Locator) {
  await expect(async () => {
    if (!(await dialog.isVisible())) await button.tap({ timeout: 1000 })
    await expect(dialog).toBeVisible({ timeout: 1000 })
  }).toPass()
}

test.describe('Dialogs on a phone', () => {
  test.use({ viewport: PHONE, isMobile: true, hasTouch: true })

  test('searches games from the menu bar', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const dialog = page.getByRole('dialog', { name: 'Search' })
    await openDialog(page.getByRole('button', { name: 'Search', exact: true }), dialog)

    const field = dialog.getByRole('combobox')
    await expect(field).toBeFocused()
    await field.fill('mario')
    await field.press('Enter')
    await expect(page).toHaveURL(/\/games\?search=mario/)
    await expect(dialog).toBeHidden()
  })

  test('keeps the results of the home page search above the keyboard', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const dialog = page.getByRole('dialog', { name: 'Search' })
    await openDialog(page.getByRole('button', { name: /^Search games, devices/ }), dialog)

    const height = 460
    await page.setViewportSize({ width: PHONE.width, height })
    await dialog.getByRole('combobox').fill('mario')
    const results = dialog.getByRole('listbox')
    await expect(results.getByRole('option').first()).toBeVisible()
    const area = await results.locator('..').boundingBox()
    expect(area && area.y + area.height).toBeLessThanOrEqual(height)
  })

  test('scrolls the filters without moving the page behind them', async ({ page }) => {
    await page.goto('/listings', { waitUntil: 'domcontentloaded' })
    const openButton = page.getByRole('button', { name: /^Filters/ })
    const dialog = page.getByRole('dialog', { name: 'Filters' })
    await openDialog(openButton, dialog)
    const scrollBefore = await page.evaluate(() => window.scrollY)

    const box = await dialog.boundingBox()
    expect(box).toEqual({ x: 0, y: 0, ...PHONE })
    await page.mouse.move(PHONE.width / 2, PHONE.height / 2)
    await page.mouse.wheel(0, 2000)
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore)

    const showReports = dialog.getByRole('button', { name: /^Show [\d,]+ reports?$/ })
    await expect(showReports).toBeInViewport()
    await showReports.tap()
    await expect(dialog).toBeHidden()
    await expect(openButton).toBeFocused()
  })
})
