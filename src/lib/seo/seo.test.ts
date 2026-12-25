import { describe, expect, it } from 'vitest'
import { defaultMetadata, generatePageMetadata, siteConfig } from './metadata'
import { breadcrumbData, reportReviewData } from './structured-data'

describe('page metadata', () => {
  const metadata = generatePageMetadata("Luigi's Mansion & Friends", 'How it runs.', '/games/1')

  it('leaves the escaping to the page, so names stay readable', () => {
    expect(metadata.title).toBe("Luigi's Mansion & Friends")
    expect(metadata.openGraph?.title).toBe("Luigi's Mansion & Friends | EmuReady")
  })

  it('names the site in the preview of every page', () => {
    expect(metadata.openGraph).toMatchObject({ siteName: 'EmuReady', type: 'website' })
    expect(metadata.twitter).toMatchObject({ card: 'summary_large_image' })
  })

  it('gives each page its own address, and pages without one no address of another page', () => {
    expect(metadata.alternates?.canonical).toBe(`${siteConfig.url}/games/1`)
    expect(defaultMetadata.alternates).toBeUndefined()
  })
})

describe('structured data', () => {
  const report = {
    path: '/listings/1',
    game: { title: "Luigi's Mansion", imageUrl: null },
    emulatorName: 'Dolphin',
    hardwareName: 'Odin 2',
    authorName: 'Luna',
    createdAt: new Date('2026-12-01T00:00:00Z'),
    notes: null,
  }

  it.each([
    { rating: 'Perfect', performanceRank: 1, ratingValue: 8 },
    { rating: 'Nothing', performanceRank: 8, ratingValue: 1 },
  ])('gives $rating $ratingValue of 8 points', ({ performanceRank, ratingValue }) => {
    expect(reportReviewData({ ...report, performanceRank })).toMatchObject({
      reviewRating: { ratingValue, bestRating: 8, worstRating: 1 },
      itemReviewed: { name: "Luigi's Mansion" },
    })
  })

  it('starts the path to a page at home', () => {
    const { itemListElement } = breadcrumbData([{ name: 'Games', path: '/games' }])

    expect(itemListElement.map((entry) => [entry.position, entry.item.name])).toEqual([
      [1, 'Home'],
      [2, 'Games'],
    ])
  })
})
