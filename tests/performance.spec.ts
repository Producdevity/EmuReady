import { type Response } from '@playwright/test'
import { test, expect } from './fixtures'
import { GamesPage } from './pages/GamesPage'
import { HomePage } from './pages/HomePage'

test.describe('Performance Tests', () => {
  test('should optimize bundle size and resources', async ({ page }) => {
    const scripts: Response[] = []

    page.on('response', (response) => {
      if (response.request().resourceType() === 'script') scripts.push(response)
    })

    const homePage = new HomePage(page)
    await homePage.goto()
    await page.waitForLoadState('load')

    const { origin } = new URL(page.url())
    const ownScripts = scripts.filter((script) => new URL(script.url()).origin === origin)
    const sizes = await Promise.all(
      ownScripts.map(async (script) => (await script.body()).byteLength),
    )
    const scriptBytes = sizes.reduce((total, size) => total + size, 0)

    expect(scriptBytes).toBeGreaterThan(0)
    expect(scriptBytes).toBeLessThan(3 * 1024 * 1024)
  })

  test('should complete repeated navigation with page data loaded', async ({ page }) => {
    const failedCoreApiResponses: string[] = []

    page.on('response', (response) => {
      if (response.url().includes('/api/trpc/')) {
        const status = response.status()
        if (status >= 400) failedCoreApiResponses.push(`${status} ${response.url()}`)
      }
    })

    const gamesPage = new GamesPage(page)
    await gamesPage.goto()
    await gamesPage.verifyPageLoaded()

    await gamesPage.navigateToHome()
    await expect(page.getByRole('heading', { name: /know before you load/i })).toBeVisible()

    await gamesPage.goto()
    await gamesPage.verifyPageLoaded()

    expect(failedCoreApiResponses).toEqual([])
  })
})

test.describe('Mobile Performance Tests', () => {
  test('should minimize layout shifts', async ({ page }) => {
    await page.addInitScript(() => {
      let cls = 0
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const layoutShiftEntry = entry as PerformanceEntry & {
            hadRecentInput?: boolean
            value?: number
          }
          if (!layoutShiftEntry.hadRecentInput) {
            cls += layoutShiftEntry.value || 0
          }
        }
      }).observe({ entryTypes: ['layout-shift'] })
      ;(window as Window & { getCLS?: () => number }).getCLS = () => cls
    })

    const gamesPage = new GamesPage(page)
    await gamesPage.goto()
    await expect(gamesPage.gameItems.first()).toBeVisible()
    await page.waitForLoadState('load')

    const cumulativeLayoutShift = await page.evaluate(
      () => (window as Window & { getCLS?: () => number }).getCLS?.() ?? 0,
    )

    expect(cumulativeLayoutShift).toBeLessThan(0.25)
  })
})
