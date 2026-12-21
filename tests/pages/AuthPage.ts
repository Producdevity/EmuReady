import { BasePage } from './BasePage'
import type { Page } from '@playwright/test'

export class AuthPage extends BasePage {
  constructor(page: Page) {
    super(page)
  }

  get userButton() {
    return this.page.getByRole('button', { name: /open user menu/i })
  }
}
