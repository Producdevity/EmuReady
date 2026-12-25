import { type MetadataRoute } from 'next'
import { connection } from 'next/server'
import { reportHref } from '@/data/report-kinds'
import { ListingType } from '@/schemas/common'
import {
  getApprovedGamesForSitemap,
  getApprovedReportsForSitemap,
  getHardwareForSitemap,
} from '@/server/db/seo-queries'

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.emuready.com'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The image is built against an empty database, so a sitemap prerendered at build time lists no games or reports.
  await connection()

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: appUrl,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${appUrl}/games`,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${appUrl}/listings`,
      changeFrequency: 'hourly',
      priority: 0.9,
    },
    {
      url: `${appUrl}/pc-listings`,
      changeFrequency: 'hourly',
      priority: 0.9,
    },
    {
      url: `${appUrl}/emulators`,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${appUrl}/devices`,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${appUrl}/terms`,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${appUrl}/privacy`,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
  ]

  try {
    const games = await getApprovedGamesForSitemap(1000)

    const gamePages: MetadataRoute.Sitemap = games
      ? games.map((game) => ({
          url: `${appUrl}/games/${game.id}`,
          lastModified: game.createdAt,
          changeFrequency: 'weekly',
          priority: 0.7,
        }))
      : []

    const hardware = await getHardwareForSitemap()
    const hardwarePages: MetadataRoute.Sitemap = [
      ...hardware.emulators.map((address) => `/emulators/${address}`),
      ...hardware.devices.map((address) => `/devices/${address}`),
    ].map((path) => ({ url: `${appUrl}${path}`, changeFrequency: 'weekly', priority: 0.7 }))

    const reportPages: MetadataRoute.Sitemap = []
    for (const reportType of ListingType.options) {
      const reports = await getApprovedReportsForSitemap(reportType, 500)
      for (const report of reports) {
        reportPages.push({
          url: `${appUrl}${reportHref(reportType, report.id)}`,
          lastModified: report.createdAt,
          changeFrequency: 'monthly',
          priority: 0.6,
        })
      }
    }

    return [...staticPages, ...hardwarePages, ...gamePages, ...reportPages]
  } catch (error) {
    console.error('Error generating sitemap:', error)
    return staticPages
  }
}
