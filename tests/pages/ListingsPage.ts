import { expect } from '@playwright/test'
import { BasePage } from './BasePage'
import type { Page } from '@playwright/test'

type Column = 'Device' | 'Emulator' | 'Rating'

/** Cells have a name with details below it, such as a device and its chip. */
function firstLine(text: string) {
  return text.trim().split('\n')[0]
}

export class ListingsPage extends BasePage {
  constructor(page: Page) {
    super(page)
  }

  get pageHeading() {
    return this.page.getByRole('heading', { name: /handheld reports?/i }).first()
  }

  get filters() {
    return this.page.getByRole('region', { name: 'Filters', exact: true })
  }

  get searchInput() {
    return this.page.getByRole('searchbox', { name: 'Search in these reports' })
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
    return this.page.getByText(/^No title or note contains/)
  }

  get clearFiltersButton() {
    return this.page.getByRole('button', { name: 'Clear all', exact: true })
  }

  async goto() {
    await this.page.goto('/listings')
    await this.waitForPageLoad()
  }

  async searchListings(query: string) {
    await this.searchInput.fill(query)
    await expect(this.page).toHaveURL((url) => url.searchParams.get('search') === query)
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
    return firstLine(await cell.innerText())
  }

  async expectColumn(column: Column, value: string) {
    const cells = this.listingItems.locator(`td:nth-child(${(await this.columnIndex(column)) + 1})`)
    await expect
      .poll(async () => [...new Set((await cells.allInnerTexts()).map(firstLine))])
      .toEqual([value])
  }

  private async columnIndex(column: Column) {
    await expect(this.listingItems.first()).toBeVisible()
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
