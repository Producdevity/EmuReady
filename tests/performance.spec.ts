import { type Response } from '@playwright/test'
import { test, expect } from './fixtures'
import { GamesPage } from './pages/GamesPage'
import { HomePage } from './pages/HomePage'
import { ListingsPage } from './pages/ListingsPage'

test.describe('Performance Tests', () => {
  test('should load home page within acceptable time', async ({ page }) => {
    const startTime = Date.now()

    const homePage = new HomePage(page)
    await homePage.goto()

    const loadTime = Date.now() - startTime

    expect(loadTime).toBeLessThan(10000)
  })

  test('should not have memory leaks during navigation', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'performance.memory API is only available in Chromium')

    const getMemoryUsage = () =>
      page.evaluate(() => {
        const perf = performance as Performance & {
          memory?: { usedJSHeapSize: number; totalJSHeapSize: number }
        }
        return perf.memory
          ? {
              usedJSHeapSize: perf.memory.usedJSHeapSize,
              totalJSHeapSize: perf.memory.totalJSHeapSize,
            }
          : null
      })

    const homePage = new HomePage(page)
    await homePage.goto()

    const initialMemory = await getMemoryUsage()
    test.skip(initialMemory === null, 'performance.memory API not available')

    for (let i = 0; i < 5; i++) {
      await homePage.navigateToGames()
      await homePage.navigateToHandheld()
      await homePage.navigateToPC()
      await homePage.navigateToHome()
    }

    await page.evaluate(() => {
      if (window.gc) window.gc()
    })

    await page.waitForLoadState('domcontentloaded')

    const finalMemory = await getMemoryUsage()
    expect(finalMemory).not.toBeNull()

    const memoryIncrease = finalMemory!.usedJSHeapSize - initialMemory!.usedJSHeapSize
    const percentIncrease = (memoryIncrease / initialMemory!.usedJSHeapSize) * 100

    expect(percentIncrease).toBeLessThan(50)
  })

  test('should handle large datasets efficiently', async ({ page }) => {
    const listingsPage = new ListingsPage(page)

    const startTime = Date.now()
    await listingsPage.goto()
    const loadTime = Date.now() - startTime

    expect(loadTime).toBeLessThan(15000)

    await expect(listingsPage.pageHeading).toBeVisible()
  })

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

  test('should keep the games page usable after scrolling', async ({ page }) => {
    const gamesPage = new GamesPage(page)
    await gamesPage.goto()
    await gamesPage.verifyPageLoaded()

    await expect(page.getByRole('navigation', { name: /pagination/i })).toBeVisible()

    await page.getByRole('button', { name: /go to next page/i }).click()
    await expect(page).toHaveURL(/[?&]page=2/)
    await expect(gamesPage.pageHeading).toBeVisible()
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
  test('should have optimized mobile performance', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })

    const client = await page.context().newCDPSession(page)
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 })

    const startTime = Date.now()
    const homePage = new HomePage(page)
    await homePage.goto()
    const loadTime = Date.now() - startTime

    expect(loadTime).toBeLessThan(15000)

    const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content')
    expect(viewportMeta).toContain('width=device-width')
  })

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
    await page.waitForLoadState('domcontentloaded')

    const cumulativeLayoutShift = await page.evaluate(
      () => (window as Window & { getCLS?: () => number }).getCLS?.() ?? 0,
    )

    expect(cumulativeLayoutShift).toBeLessThan(0.25)
  })
})
