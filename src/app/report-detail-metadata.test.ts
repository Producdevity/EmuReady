import { describe, expect, it, vi } from 'vitest'
import { siteConfig } from '@/lib/seo/metadata'
import { generateMetadata as handheldMetadata } from './listings/[id]/page'
import { generateMetadata as pcMetadata } from './pc-listings/[id]/page'

vi.mock('@/server/db/seo-queries', () => ({
  getListingForSEO: vi.fn(async () => null),
  getPcListingForSEO: vi.fn(async () => null),
}))

describe.each([
  { kind: 'handheld', generateMetadata: handheldMetadata, route: 'listings' },
  { kind: 'pc', generateMetadata: pcMetadata, route: 'pc-listings' },
])('$kind report page without a public report', ({ generateMetadata, route }) => {
  it('keeps the page out of search results under its own address', async () => {
    const metadata = await generateMetadata({ params: Promise.resolve({ id: 'report-1' }) })

    expect(metadata.robots).toEqual({ index: false })
    expect(metadata.alternates?.canonical).toBe(`${siteConfig.url}/${route}/report-1`)
  })
})
