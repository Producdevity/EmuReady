import { test, expect } from './fixtures'
import { getPicker, openPicker, searchPicker } from './helpers/pickers'
import type { Locator, Page } from '@playwright/test'

const PHONE = { width: 390, height: 844 }
const TABLET = { width: 820, height: 1180 }
const MIN_TOUCH_SIZE = 44

async function getBox(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Expected the element to be visible')
  return box
}

async function scrollToEnd(surface: Locator) {
  await surface.getByRole('listbox').evaluate((list) => {
    const scroller = list.parentElement
    if (scroller) scroller.scrollTop = scroller.scrollHeight
  })
}

async function openDeviceForm(page: Page) {
  await page.goto('/admin/devices', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('list', { name: 'Devices' })).toBeVisible()
  await page.getByRole('button', { name: 'Add device' }).click()
  return page.getByRole('form', { name: 'Add device' })
}

test.describe('Pickers on a phone', () => {
  test.use({
    viewport: PHONE,
    isMobile: true,
    hasTouch: true,
    storageState: 'tests/.auth/super_admin.json',
  })

  test('fills the screen, loads more while scrolling and leaves the page in place', async ({
    page,
  }) => {
    await page.goto('/listings/new', { waitUntil: 'domcontentloaded' })
    const field = getPicker(page, 'Device')
    // The field is replaced once while the page hydrates.
    await expect(() => field.scrollIntoViewIfNeeded({ timeout: 1000 })).toPass()
    const scrollBefore = await page.evaluate(() => window.scrollY)

    const surface = await openPicker(page, 'Device')
    expect(await getBox(surface)).toEqual({ x: 0, y: 0, ...PHONE })

    const options = surface.getByRole('option')
    await expect(options.first()).toBeVisible()
    const loaded = await options.count()
    expect(loaded).toBeLessThanOrEqual(100)
    expect((await getBox(options.first())).height).toBeGreaterThanOrEqual(MIN_TOUCH_SIZE)

    await scrollToEnd(surface)
    await expect.poll(() => options.count()).toBeGreaterThan(loaded)
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore)

    await surface.getByRole('button', { name: 'Close' }).click()
    await expect(surface).toBeHidden()
    await expect(field).toBeFocused()
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore)
  })

  test('does not zoom in on the search field', async ({ page }) => {
    await page.goto('/listings/new', { waitUntil: 'domcontentloaded' })
    const surface = await openPicker(page, 'Game')
    const search = surface.getByRole('combobox')
    await expect(search).toBeFocused()
    // iOS zooms in on fields with smaller text.
    await expect(search).toHaveCSS('font-size', '16px')
  })

  test('works in an admin form', async ({ page }) => {
    const form = await openDeviceForm(page)
    const surface = await openPicker(page, 'Chip, optional')
    expect(await getBox(surface)).toEqual({ x: 0, y: 0, ...PHONE })

    const option = await searchPicker(surface, 'Snapdragon 8 Gen 2')
    const name = await option.innerText()
    await option.click()
    await expect(surface).toBeHidden()
    await expect(getPicker(page, 'Chip, optional')).toContainText(name.trim())
    await expect(form).toBeVisible()
  })
})

test.describe('Pickers on a tablet', () => {
  test.use({
    viewport: TABLET,
    isMobile: true,
    hasTouch: true,
    storageState: 'tests/.auth/super_admin.json',
  })

  test('stays attached to the field and follows it when the screen turns', async ({ page }) => {
    await page.goto('/listings/new', { waitUntil: 'domcontentloaded' })
    const surface = await openPicker(page, 'Device')
    // The open list hides the rest of the page from assistive technology.
    const field = page.locator('button[role="combobox"][aria-expanded="true"]')

    const isAttached = async () => {
      const fieldBox = await getBox(field)
      const listBox = await getBox(surface)
      const gap =
        listBox.y > fieldBox.y
          ? listBox.y - fieldBox.y - fieldBox.height
          : fieldBox.y - listBox.y - listBox.height
      return Math.abs(listBox.x - fieldBox.x) <= 1 && Math.round(gap) === 8
    }
    await expect.poll(isAttached).toBe(true)
    await page.setViewportSize({ width: TABLET.height, height: TABLET.width })
    await expect.poll(isAttached).toBe(true)
  })
})

test('the sort button on a phone fits its longest label', async ({ page }) => {
  await page.setViewportSize(PHONE)
  await page.goto('/pc-listings', { waitUntil: 'domcontentloaded' })
  const button = getPicker(page, 'Sort by').filter({ visible: true })
  await expect(button).toHaveText(/Newest/)
  await expect(button.locator('svg')).toBeVisible()

  const spaceAfterArrow = () =>
    button.evaluate((element) => {
      const arrow = element.querySelector('svg')
      if (!arrow) return 0
      return element.getBoundingClientRect().right - arrow.getBoundingClientRect().right
    })
  await expect.poll(spaceAfterArrow).toBeGreaterThan(0)
})
