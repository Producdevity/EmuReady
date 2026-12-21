import { test, expect } from './fixtures'

const UNCACHED = 'private, no-cache, no-store, max-age=0, must-revalidate'

test.describe('Page responses are not stored by the browser', () => {
  test('prerendered page document', async ({ page }) => {
    const response = await page.goto('/')
    expect(response?.headers()['cache-control']).toBe(UNCACHED)
  })

  test('navigation payload for a prerendered page', async ({ request }) => {
    const requests: Record<string, string>[] = [
      { RSC: '1' },
      { RSC: '1', 'Next-Router-Prefetch': '1' },
    ]
    for (const headers of requests) {
      const response = await request.get('/', { headers })
      expect(response.headers()['content-type']).toContain('text/x-component')
      expect(response.headers()['cache-control']).toBe(UNCACHED)
    }
  })
})
