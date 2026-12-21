import { expect } from '@playwright/test'
import type { Locator } from '@playwright/test'

/** Passes once at least one row is listed and every listed row matches. */
export async function expectEveryRowToMatch(rows: Locator, pattern: RegExp) {
  await expect
    .poll(async () => {
      const texts = await rows.allInnerTexts()
      return texts.length > 0 && texts.every((text) => pattern.test(text))
    })
    .toBe(true)
}
