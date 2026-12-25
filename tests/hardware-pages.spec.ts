import storageKeys from '@/data/storageKeys'
import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

const WIDTHS = [360, 390, 768, 1440]
const UNKNOWN = 'no-such-name-anywhere'

const KINDS = [
  {
    list: '/emulators',
    title: 'Emulators',
    search: 'Search emulators or systems',
    request: 'hardwareResults.emulator',
  },
  {
    list: '/devices',
    title: 'Devices',
    search: 'Search devices or chips',
    request: 'hardwareResults.device',
  },
]

function detailLinks(page: Page, list: string) {
  return page.getByRole('main').locator(`a[href^="${list}/"]`)
}

/** Opens the first entry of a list, so the test needs no particular emulator or device. */
async function openFirstDetail(page: Page, list: string) {
  await page.goto(list)
  const link = detailLinks(page, list).first()
  const href = await link.getAttribute('href')
  if (!href) throw new Error(`Expected an entry on ${list}`)
  await link.click()
  await page.waitForURL(`**${href}`)
  return href
}

for (const { list, title, search, request } of KINDS) {
  test.describe(title, () => {
    test('come with the page, before its scripts run', async ({ page }) => {
      await page.route('**/_next/static/**/*.js', (route) => route.abort())
      await page.goto(list)

      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
      await expect(detailLinks(page, list).first()).toBeVisible()
    })

    test('are not asked for again when they came with the page', async ({ page }) => {
      const detail = await openFirstDetail(page, list)
      const requests: string[] = []
      page.on('request', (sent) => requests.push(sent.url()))

      for (const path of [list, detail]) {
        await page.goto(path)
        // The button knows the device of the reader, so the page has started.
        await expect(
          page.getByRole('button', { name: /choose.*device|set as my/i }).first(),
        ).toBeEnabled()
        await page.waitForLoadState('networkidle')
      }

      expect(requests.filter((url) => url.includes('/_next/static/'))).not.toHaveLength(0)
      expect(requests.filter((url) => url.includes(request))).toHaveLength(0)
    })

    test('lead to a page with its own address and back', async ({ page }) => {
      const href = await openFirstDetail(page, list)

      const heading = page.getByRole('heading', { level: 1 })
      await expect(heading).not.toHaveText(title)
      const name = (await heading.textContent()) ?? ''
      await expect(page).toHaveTitle(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        new RegExp(`${href}$`),
      )

      await page
        .getByRole('navigation', { name: 'Breadcrumb' })
        .getByRole('link', { name: title })
        .click()
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    })

    test('are searched, and the search stays in the address', async ({ page }) => {
      await page.goto(list)
      await page.getByRole('searchbox', { name: search }).fill(UNKNOWN)

      await expect(page.getByText(`“${UNKNOWN}”`)).toBeVisible()
      await expect(page).toHaveURL(new RegExp(`search=${UNKNOWN}`))
      await page.reload()
      await expect(page.getByRole('searchbox', { name: search })).toHaveValue(UNKNOWN)
    })

    test('show a page not found for an unknown name', async ({ page }) => {
      await page.goto(`${list}/${UNKNOWN}`)
      await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
    })

    test('fit every width and name every control', async ({ page }) => {
      const detail = await openFirstDetail(page, list)

      for (const path of [list, detail]) {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: 900 })
          await expect
            .poll(() => page.evaluate(() => document.documentElement.scrollWidth), {
              message: `${path} at ${width} px`,
            })
            .toBeLessThanOrEqual(width)
        }
        const main = page.getByRole('main')
        for (const role of ['button', 'link', 'radio'] as const) {
          for (const control of await main.getByRole(role).all()) {
            await expect(control).toHaveAccessibleName(/\S/)
          }
        }
      }
    })
  })
}

test('emulators are listed by system or by name', async ({ page }) => {
  await page.goto('/emulators')
  await page.getByRole('radio', { name: 'A to Z' }).check({ force: true })

  await expect(page).toHaveURL(/view=az/)
  await expect(page.getByRole('navigation', { name: 'Systems' })).toHaveCount(0)
  await expect(detailLinks(page, '/emulators').first()).toBeVisible()
})

test('a brand is opened with the keyboard', async ({ page }) => {
  await page.goto('/devices')
  const brand = page
    .getByRole('navigation', { name: 'Brands' })
    .locator('a[href*="brand="]')
    .first()
  const href = (await brand.getAttribute('href')) ?? ''
  await brand.press('Enter')

  await expect(page).toHaveURL(new RegExp(`${href.replace('?', '\\?')}$`))
  await expect(brand).toHaveAttribute('aria-current', 'page')
})

test('the chosen device stays on its page and in the list', async ({ page }) => {
  await openFirstDetail(page, '/devices')
  const name = (await page.getByRole('heading', { level: 1 }).textContent()) ?? ''
  await page.getByRole('button', { name: 'Set as my device' }).click()
  await expect(page.getByRole('button', { name: 'My device', pressed: true })).toBeVisible()

  await page.goto('/devices')
  await expect(
    page.getByRole('region', { name: 'My device' }).getByRole('link', { name }),
  ).toBeVisible()
})

test('old addresses lead to the new pages', async ({ page }) => {
  await openFirstDetail(page, '/devices')
  const url = page.url()
  await page.getByRole('button', { name: 'Set as my device' }).click()
  await expect(page.getByRole('button', { name: 'My device', pressed: true })).toBeVisible()
  const saved = await page.evaluate(
    (key) => localStorage.getItem(key),
    storageKeys.reportFilters.myDevices,
  )
  const id = /[0-9a-f-]{36}/.exec(saved ?? '')?.[0]

  await page.goto(`/devices?deviceId=${id}&page=2`)
  await expect(page).toHaveURL(url)
})
