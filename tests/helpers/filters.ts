import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/** The row of a filter in the column, such as "System". */
export function getFilterRow(page: Page, name: string): Locator {
  return page
    .getByRole('region', { name: 'Filters', exact: true })
    .locator('button[aria-expanded]')
    .filter({ has: page.getByText(name, { exact: true }) })
}

export async function openFilterPanel(page: Page, name: string): Promise<Locator> {
  const row = getFilterRow(page, name)
  const panel = page.getByRole('region', { name, exact: true })

  // A click before the page has hydrated does nothing.
  await expect(async () => {
    if (!(await panel.isVisible())) await row.click({ timeout: 1000 })
    await expect(panel).toBeVisible({ timeout: 1000 })
  }).toPass()
  return panel
}

export async function closeFilterPanel(panel: Locator) {
  await panel.getByRole('button', { name: /^Close / }).click()
  await expect(panel).toBeHidden()
}

/** Chooses an option by its name and leaves the panel open. */
export async function chooseFilterOption(panel: Locator, name: string) {
  await expect(panel.getByRole('checkbox').first()).toBeVisible()
  const search = panel.getByRole('searchbox')
  if (await search.isVisible()) await search.fill(name)
  const option = panel
    .getByRole('listitem')
    .filter({ has: panel.page().getByText(name, { exact: true }) })
    .getByRole('checkbox')
    .first()
  await option.check()
}

/** Chooses one option of a filter and closes its panel, so that the next filter can be opened. */
export async function addFilter(page: Page, name: string, option: string) {
  const panel = await openFilterPanel(page, name)
  await chooseFilterOption(panel, option)
  await closeFilterPanel(panel)
}
