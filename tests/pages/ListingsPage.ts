import { expect } from '@playwright/test'
import { BasePage } from './BasePage'
import { getPicker } from '../helpers/pickers'
import type { Page } from '@playwright/test'

type Column = 'Device' | 'Emulator' | 'Performance'

export class ListingsPage extends BasePage {
  constructor(page: Page) {
    super(page)
  }

  get pageHeading() {
    return this.page.getByRole('heading', { name: /handheld reports/i }).first()
  }

  get filtersHeading() {
    return this.page.locator('h2').filter({ hasText: /filters/i })
  }

  get searchInput() {
    return this.page.getByRole('main').getByRole('searchbox', { name: /search/i })
  }

  get addReportButton() {
    return this.page.getByRole('link', { name: /add.*report/i })
  }

  get listingItems() {
    return this.page.locator('table tbody tr').filter({
      has: this.page.locator('a[href^="/listings/"]:not([href^="/listings/new"])'),
    })
  }

  get noListingsMessage() {
    return this.page.getByText(/no reports found/i)
  }

  get deviceFilter() {
    return getPicker(this.page, 'Devices')
  }

  get emulatorFilter() {
    return getPicker(this.page, 'Emulators')
  }

  get performanceFilter() {
    return getPicker(this.page, 'Performance')
  }

  get systemFilter() {
    return getPicker(this.page, 'Systems')
  }

  get clearFiltersButton() {
    return this.page.getByRole('button', { name: /^clear all$/i })
  }

  async goto() {
    await this.page.goto('/listings')
    await this.waitForPageLoad()
  }

  async searchListings(query: string) {
    await this.searchInput.fill(query)
    await this.page.keyboard.press('Enter')
    await expect(this.page).toHaveURL(/[?&]search=/)
  }

  async clickFirstListing() {
    const firstRow = this.listingItems.first()
    await expect(firstRow).toBeVisible()
    const link = firstRow.locator('td').first().getByRole('link').first()
    await expect(link).toBeVisible()
    const href = await link.getAttribute('href')
    if (!href) throw new Error('Expected first listing link to have an href')
    expect(href).toMatch(/^\/listings\/[^/]+$/)
    await this.page.goto(href)
    await expect(this.page).toHaveURL(/\/listings\/[^/]+/)
  }

  async getFirstListingCell(column: Column) {
    const cell = this.listingItems
      .first()
      .locator('td')
      .nth(await this.columnIndex(column))
    await expect(cell).toBeVisible()
    return (await cell.innerText()).trim()
  }

  async expectColumn(column: Column, value: string) {
    const cells = this.listingItems.locator(`td:nth-child(${(await this.columnIndex(column)) + 1})`)
    await expect
      .poll(async () => [...new Set((await cells.allInnerTexts()).map((text) => text.trim()))])
      .toEqual([value])
  }

  private async columnIndex(column: Column) {
    const headers = await this.page.locator('table thead th').allInnerTexts()
    const index = headers.findIndex(
      (header) => header.trim().toLowerCase() === column.toLowerCase(),
    )
    if (index < 0) throw new Error(`Column "${column}" is not in the reports table`)
    return index
  }

  async verifyPageLoaded() {
    await expect(this.pageHeading).toBeVisible()
  }
}
