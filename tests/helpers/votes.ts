import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/** Opens the newest report that is not the user's own. Nobody votes on their own report. */
export async function openReportToVoteOn(page: Page, path: '/listings' | '/pc-listings') {
  await page.goto(path)
  const links = page.locator(`tbody tr td:first-child a[href^="${path}/"]`)
  await expect(links.first()).toBeVisible()
  const addresses = await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')))

  const question = page.getByRole('heading', { name: 'Was this report helpful?' })
  const ownVotes = page.getByRole('heading', { name: 'Votes', exact: true })
  for (const address of new Set(addresses)) {
    if (!address) continue
    await page.goto(address)
    await expect(page.getByRole('button', { name: 'Open user menu' })).toBeVisible()
    await expect(question.or(ownVotes)).toBeVisible()
    if (await question.isVisible()) return
  }
  throw new Error(`Every report on the first page of ${path} is the user's own`)
}

/** The button changes at once and is locked while the vote is saved, so wait for the server. */
export async function sendVote(button: Locator) {
  const saved = button
    .page()
    .waitForResponse(
      (response) => response.request().method() === 'POST' && /istings\.vote/.test(response.url()),
    )
  await button.click()
  expect((await saved).ok()).toBe(true)
}
