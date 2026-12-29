import { test, expect } from './fixtures'
import type { Request } from '@playwright/test'

function serializedRequest(request: Request) {
  return decodeURIComponent(`${request.url()} ${request.postData() ?? ''}`)
}

test.describe('Admin chips', () => {
  test.use({ storageState: 'tests/.auth/super_admin.json' })

  test('asks for one page of chips and opens one', async ({ page }) => {
    const socsRequestPromise = page.waitForRequest((request) =>
      request.url().includes('/api/trpc/socs.get'),
    )

    await page.goto('/admin/socs', { waitUntil: 'domcontentloaded' })
    await expect(page).toHaveURL(/\/admin\/socs/)

    const socsRequest = await socsRequestPromise
    const requestPayload = serializedRequest(socsRequest)
    expect(requestPayload).toContain('"page":1')
    expect(requestPayload).toContain('"limit":20')

    await expect(page.getByRole('heading', { level: 1, name: 'Chips' })).toBeVisible()

    const chips = page.getByRole('list', { name: 'Chips' }).getByRole('listitem')
    await expect(chips.first()).toContainText(/\d+ devices?$/)

    await chips.first().getByRole('button').click()
    const form = page.getByRole('form', { name: 'Edit chip' })
    await expect(form.getByRole('textbox', { name: 'Name' })).not.toHaveValue('')
    await expect(form.getByRole('textbox', { name: 'Maker' })).not.toHaveValue('')
  })
})
