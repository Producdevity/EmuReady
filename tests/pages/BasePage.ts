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

  get reportsLink() {
    return this.navigation.getByRole('link', { name: 'Reports' })
  }

  get devicesLink() {
    return this.navigation.getByRole('link', { name: 'Devices' })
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
}
