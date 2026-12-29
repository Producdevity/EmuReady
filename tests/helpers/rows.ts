import { expect } from '@playwright/test'
import type { Locator } from '@playwright/test'

export async function expectEveryRowToMatch(rows: Locator, pattern: RegExp) {
  await expect
    .poll(async () => {
      const texts = await rows.allInnerTexts()
      return texts.length > 0 && texts.every((text) => pattern.test(text))
    })
    .toBe(true)
}
