import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

type Name = string | RegExp

function byName(name: Name) {
  return { name, exact: typeof name === 'string' }
}

export function getPicker(page: Page, name: Name): Locator {
  return page.getByRole('combobox', byName(name)).and(page.locator('button'))
}

/** Opens a picker and returns its surface: a popover, or a full screen on phones. */
export async function openPicker(page: Page, name: Name): Promise<Locator> {
  const field = getPicker(page, name)
  const surface = page.getByRole('dialog').filter({ has: page.getByRole('listbox', byName(name)) })

  // A click before the page has hydrated does nothing.
  await expect(async () => {
    if (!(await surface.isVisible())) await field.click()
    await expect(surface).toBeVisible({ timeout: 1000 })
  }).toPass()
  return surface
}

export async function searchPicker(surface: Locator, search: string): Promise<Locator> {
  await surface.getByRole('combobox').fill(search)
  // Matching options of the previous search can still be visible until the new one is done.
  await expect(surface.getByRole('listbox')).toHaveAttribute('aria-busy', 'false')
  const option = surface.getByRole('option').filter({ hasText: search }).first()
  await expect(option).toBeVisible()
  return option
}

/** Picks from a short list, which has no search. */
export async function pickChoice(page: Page, name: Name, choice: Name) {
  const surface = await openPicker(page, name)
  await surface.getByRole('option', byName(choice)).click()
  await expect(surface).toBeHidden()
}

export async function chooseOption(page: Page, name: Name, search: string) {
  const surface = await openPicker(page, name)
  await (await searchPicker(surface, search)).click()
  await expect(surface).toBeHidden()
}
