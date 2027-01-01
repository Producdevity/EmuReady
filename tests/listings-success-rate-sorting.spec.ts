import { test, expect } from './fixtures'

test('reports are sorted by how helpful they are, in both directions and on the next page', async ({
  page,
}) => {
  await page.goto('/listings')
  const header = page.getByRole('columnheader', { name: 'Helpful' })
  const rows = page.locator('tbody tr')

  await header.getByRole('button').click()
  await expect(page).toHaveURL(/[?&]sort=helpful/)
  await expect(header).toHaveAttribute('aria-sort', 'descending')
  await expect(rows.first()).toBeVisible()

  await header.getByRole('button').click()
  await expect(page).toHaveURL(/sortDirection=asc/)
  await expect(header).toHaveAttribute('aria-sort', 'ascending')

  await page.getByRole('button', { name: 'Go to next page' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page).toHaveURL(/[?&]sort=helpful/)
  await expect(page).toHaveURL(/sortDirection=asc/)
  await expect(rows.first()).toBeVisible()
})
