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

async function openFirstDetail(page: Page, list: string) {
  await page.goto(list)
  const link = detailLinks(page, list).first()
  const href = await link.getAttribute('href')
  if (!href) throw new Error(`Expected an entry on ${list}`)
  await link.click()
  await page.waitForURL(`**${href}`)
  return href
}

async function expectToFitEveryWidth(page: Page) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 })
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth), {
        message: `${page.url()} at ${width} px`,
      })
      .toBeLessThanOrEqual(width)
  }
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
      let requests: string[] = []
      page.on('request', (sent) => requests.push(sent.url()))

      for (const path of [list, detail]) {
        // The server leaves the rows to the browser when they take it too long.
        await expect(async () => {
          requests = []
          await page.goto(path)
          // The button knows the device of the reader, so the page has started.
          await expect(
            page.getByRole('button', { name: /choose.*device|set as your/i }).first(),
          ).toBeEnabled()
          await page.waitForLoadState('networkidle')

          expect(requests.filter((url) => url.includes('/_next/static/'))).not.toHaveLength(0)
          expect(requests.filter((url) => url.includes(request))).toHaveLength(0)
        }).toPass({ timeout: 25_000 })
      }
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
        await expectToFitEveryWidth(page)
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

test('an emulator with Handheld and PC Reports fits every width', async ({ page }) => {
  await page.goto('/emulators/eden')
  const main = page.getByRole('main')
  await expect(main.getByRole('link', { name: 'View Handheld Reports' })).toBeVisible()
  await expect(main.getByRole('link', { name: 'View PC Reports' })).toBeVisible()

  await expectToFitEveryWidth(page)
})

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
  await page.getByRole('button', { name: 'Set as your device' }).click()
  await expect(page.getByRole('button', { name: 'Your device', pressed: true })).toBeVisible()

  await page.goto('/devices')
  await expect(
    page.getByRole('region', { name: 'Your device' }).getByRole('link', { name }),
  ).toBeVisible()
})

test('a found device is opened with the keyboard', async ({ page }) => {
  const href = await openFirstDetail(page, '/devices')
  const name = (await page.getByRole('heading', { level: 1 }).textContent()) ?? ''

  await page.goto('/devices')
  await page.getByRole('searchbox', { name: 'Search devices or chips' }).fill(name)
  await expect(page).toHaveURL(/search=/)
  const found = page.getByRole('main').locator(`a[href="${href}"]`).first()
  await found.press('Enter')

  await expect(page).toHaveURL(new RegExp(`${href}$`))
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
})

test('the emulators of a system are reached with the keyboard', async ({ page }) => {
  await page.goto('/emulators')
  const system = page.getByRole('navigation', { name: 'Systems' }).getByRole('link').nth(1)
  const anchor = (await system.getAttribute('href')) ?? ''
  await system.press('Enter')

  await expect(system).toHaveAttribute('aria-current', 'location')
  await expect(page).toHaveURL(new RegExp(`${anchor}$`))
  await expect(page.locator(`[id="${anchor.slice(1)}"]`)).toBeInViewport()
})

test('the emulators change between the results of the own device and of all devices', async ({
  page,
}) => {
  await openFirstDetail(page, '/devices')
  const name = (await page.getByRole('heading', { level: 1 }).textContent()) ?? ''
  await page.getByRole('button', { name: 'Set as your device' }).click()
  await expect(page.getByRole('button', { name: 'Your device', pressed: true })).toBeVisible()

  await page.goto('/emulators')
  const ofDevice = page.getByRole('button', { name: `Results from ${name}` })
  const ofAll = page.getByRole('button', { name: 'Results from All devices' })
  const devices = page.getByRole('listbox', { name: 'Your device' })
  await ofDevice.press('Enter')
  await devices.press('End')
  await devices.press('Enter')
  await expect(ofAll).toBeFocused()

  const systems = page.getByRole('main').getByRole('region')
  await page.waitForLoadState('networkidle')
  const allResults = await systems.allInnerTexts()
  await ofAll.press('Enter')
  await devices.press('Home')
  await devices.press('Enter')
  await expect(ofDevice).toBeFocused()
  await expect.poll(() => systems.allInnerTexts()).not.toEqual(allResults)
})

test('two devices are compared with the keyboard', async ({ page }) => {
  await openFirstDetail(page, '/devices')
  await page.getByRole('button', { name: 'Compare with another device' }).press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Compare with' })
  await dialog.getByRole('region').getByRole('button').first().press('Enter')

  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/compare=/)
  await page.getByRole('button', { name: 'Stop comparing' }).press('Enter')
  await expect(page).not.toHaveURL(/compare=/)
})

/** Follows no link: the address of the reports names the ID that old addresses used. */
async function readId(page: Page, link: string | RegExp, param: string) {
  const href = await page.getByRole('main').getByRole('link', { name: link }).getAttribute('href')
  const id = new URL(href ?? '', page.url()).searchParams.get(param)
  if (!id) throw new Error(`Expected ${param} in ${href}`)
  return id
}

test('old addresses lead to the new pages', async ({ page }) => {
  await openFirstDetail(page, '/emulators')
  const emulatorUrl = page.url()
  const emulatorId = await readId(page, /^\d+ Handheld Reports?$/, 'emulatorIds')
  await page.goto(`/emulators?emulatorId=${emulatorId}&order=reports`)
  await expect(page).toHaveURL(emulatorUrl)

  await openFirstDetail(page, '/devices')
  const deviceUrl = page.url()
  const deviceId = await readId(page, 'View reports', 'deviceIds')
  await page.getByRole('main').locator('a[href^="/devices?chip="]').first().click()
  await expect(page).toHaveURL(/\/devices\?chip=/)
  const chipId = await readId(page, 'View reports', 'socIds')
  await page.goto(`/devices?deviceId=${deviceId}&page=2`)
  await expect(page).toHaveURL(deviceUrl)

  await page.goto(`/devices?socId=${chipId}`)
  await expect(page).toHaveURL(`/devices?chip=${chipId}`)
  await expect(page.getByRole('link', { name: 'View reports' })).toHaveAttribute(
    'href',
    `/listings?socIds=${chipId}`,
  )
})
