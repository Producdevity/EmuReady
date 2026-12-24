import { expect } from '@playwright/test'
import { waitForPageStability } from '../helpers/test-config'
import type { Page } from '@playwright/test'

export abstract class BasePage {
  readonly page: Page

  protected constructor(page: Page) {
    this.page = page
  }

  get logo() {
    return this.page.getByRole('link', { name: /emuready/i }).first()
  }

  get navigation() {
    return this.page.getByRole('navigation', { name: 'Main' })
  }

  get handheldLink() {
    return this.navigation.getByRole('link', { name: 'Handheld Reports' })
  }

  get pcLink() {
    return this.navigation.getByRole('link', { name: 'PC Reports' })
  }

  get signInButton() {
    return this.page.getByRole('button', { name: /sign in/i }).first()
  }

  get signUpButton() {
    return this.page.getByRole('button', { name: /sign up/i }).first()
  }

  get mobileMenuButton() {
    return this.page.getByRole('button', { name: 'Open menu' })
  }

  get mobileMenu() {
    return this.page.getByRole('dialog', { name: 'Menu' })
  }

  async navigateToHome() {
    await this.page.goto('/')
    await expect(this.page).toHaveURL('/')
  }

  async navigateToHandheld() {
    await this.page.goto('/listings')
    await expect(this.page).toHaveURL('/listings')
  }

  async navigateToPC() {
    await this.page.goto('/pc-listings')
    await expect(this.page).toHaveURL('/pc-listings')
  }

  async navigateToGames() {
    await this.page.goto('/games')
    await expect(this.page).toHaveURL(/\/games/)
  }

  async clickLogo() {
    await this.logo.click()
    await expect(this.page).toHaveURL('/')
  }

  async openMobileMenu() {
    // The button does nothing until the page has hydrated.
    await expect(async () => {
      if (!(await this.mobileMenu.isVisible())) await this.mobileMenuButton.click({ timeout: 1000 })
      await expect(this.mobileMenu).toBeVisible({ timeout: 1000 })
    }).toPass()
  }

  async waitForPageLoad() {
    await waitForPageStability(this.page)
  }

  async waitForOverlaysToDisappear() {
    const clerkModal = this.page.locator('.cl-modal, .cl-modalContent')
    const count = await clerkModal.count()
    if (count > 0) {
      for (let i = 0; i < count; i++) {
        await expect(clerkModal.nth(i)).toBeHidden()
      }
    }
  }
}
