import { expect } from '@playwright/test'
import { BasePage } from './BasePage'
import type { Page } from '@playwright/test'

export class GamesPage extends BasePage {
  constructor(page: Page) {
    super(page)
  }

  get pageHeading() {
    return this.page.getByRole('heading', { level: 1, name: /games?$/ })
  }

  get searchInput() {
    return this.page.getByRole('searchbox', { name: 'Search in these games' })
  }

  get addGameButton() {
    return this.page.getByRole('link', { name: 'Add a game' })
  }

  get gameItems() {
    return this.page.locator('main a[href^="/games/"]:not([href^="/games/new"])')
  }

  async goto() {
    await this.page.goto('/games')
    await this.waitForPageLoad()
  }

  async searchGames(query: string) {
    await this.searchInput.fill(query)
    await expect(this.page).toHaveURL((url) => url.searchParams.get('search') === query)
  }

  async clickAddGame() {
    await expect(this.addGameButton).toHaveAttribute('href', '/games/new')
    await this.addGameButton.click()
    await expect(this.page).toHaveURL('/games/new')
  }

  async verifyPageLoaded() {
    await expect(this.pageHeading).toBeVisible()
  }
}
