import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

export const HANDHELD_REPORT_DESCRIPTION = 'E2E test report for admin-reports testing'
export const PC_REPORT_DESCRIPTION = 'E2E test PC report for admin-reports testing'

type FlagKind = 'Handheld' | 'PC'

export async function openFlags(page: Page, kind: FlagKind = 'Handheld') {
  await page.goto('/admin/reports', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1, name: 'Flagged reports' })).toBeVisible()
  if (kind === 'Handheld') return

  const type = page.getByRole('radiogroup', { name: 'Type' })
  await type.getByText(kind).click()
  await expect(type.getByRole('radio', { name: kind })).toBeChecked()
}

export function getFlagRows(page: Page, kind: FlagKind = 'Handheld') {
  return page.getByRole('list', { name: `Flagged ${kind} Reports` }).getByRole('listitem')
}

/** Searches for a flag by its description and opens it. */
export async function openFlag(page: Page, kind: FlagKind, description: string) {
  await openFlags(page, kind)
  await page.getByRole('searchbox', { name: 'Search flags' }).fill(description)
  await expect(page).toHaveURL(/search=/)
  await getFlagRows(page, kind).first().getByRole('button').click()
  await expect(page.getByText(description, { exact: true })).toBeVisible()
}

export async function expectFlagDetails(page: Page, kind: FlagKind) {
  const hardware = kind === 'PC' ? 'Hardware' : 'Device'
  for (const label of ['Reason', 'Flagged by', hardware, 'Emulator']) {
    await expect(page.getByRole('term').filter({ hasText: label }).first()).toBeVisible()
  }
  await expect(page.getByText(`${kind} Report by`)).toBeVisible()
  await expect(page.getByRole('link', { name: 'View report' })).toHaveAttribute(
    'href',
    kind === 'PC' ? /^\/pc-listings\// : /^\/listings\//,
  )
}
