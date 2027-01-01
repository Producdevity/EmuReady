import { BasePage } from './BasePage'
import type { Page } from '@playwright/test'

export class GameFormPage extends BasePage {
  constructor(page: Page) {
    super(page)
  }

  get pageHeading() {
    return this.page.getByRole('heading', { name: 'Add game', exact: true })
  }

  get titleInput() {
    return this.page.getByRole('textbox', { name: 'Title', exact: true })
  }

  get form() {
    return this.page.getByRole('main').locator('form')
  }

  async goto() {
    await this.page.goto('/games/new')
    await this.waitForPageLoad()
  }
}
