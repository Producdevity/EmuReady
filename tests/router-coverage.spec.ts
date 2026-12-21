import { test, expect } from './fixtures'

test.describe('Router Security Verification', () => {
  test('protected endpoints should reject unauthenticated requests', async ({ request }) => {
    const protectedEndpoints = [
      '/api/trpc/listings.create',
      '/api/trpc/users.update',
      '/api/trpc/userBans.create',
      '/api/trpc/trust.adjustTrustScore',
    ]

    for (const endpoint of protectedEndpoints) {
      const response = await request.post(endpoint, {
        data: {},
        headers: { 'Content-Type': 'application/json' },
      })
      expect([401, 403]).toContain(response.status())
    }
  })

  test('admin endpoints should reject non-admin users', async ({ browser }) => {
    const context = await browser.newContext({ storageState: 'tests/.auth/user.json' })
    const adminOnlyEndpoints = [
      '/api/trpc/users.updateRole',
      '/api/trpc/permissions.create',
      '/api/trpc/trust.runMonthlyActiveBonus',
    ]

    try {
      const page = await context.newPage()
      await page.goto('/')
      await expect(page.getByRole('button', { name: /open user menu/i })).toBeVisible()
      for (const endpoint of adminOnlyEndpoints) {
        const response = await page.request.post(endpoint, {
          data: {},
          headers: { 'Content-Type': 'application/json' },
        })
        expect(response.status(), endpoint).toBe(403)
      }
    } finally {
      await context.close()
    }
  })
})
