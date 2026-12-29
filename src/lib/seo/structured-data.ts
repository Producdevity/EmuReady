import { RATING_COUNT } from '@/data/ratings'
import { siteConfig } from './metadata'

const CONTEXT = 'https://schema.org'
const WEB_SITE = { '@type': 'WebSite', name: siteConfig.name, url: siteConfig.url }

interface Game {
  title: string
  imageUrl: string | null
  systemName?: string
}

function describeGame(game: Game) {
  return {
    '@type': 'VideoGame',
    name: game.title,
    image: game.imageUrl ?? undefined,
    gamePlatform: game.systemName,
    applicationCategory: 'Game',
  }
}

export function webSiteData() {
  return {
    '@context': CONTEXT,
    ...WEB_SITE,
    description: siteConfig.description,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${siteConfig.url}/games?search={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  }
}

export function organizationData() {
  return {
    '@context': CONTEXT,
    '@type': 'Organization',
    name: siteConfig.name,
    description: siteConfig.description,
    url: siteConfig.url,
    logo: `${siteConfig.url}/favicon/android-chrome-512x512.png`,
    sameAs: [process.env.NEXT_PUBLIC_TWITTER_URL, process.env.NEXT_PUBLIC_GITHUB_URL].filter(
      Boolean,
    ),
  }
}

export function gamePageData(page: { path: string; description: string; game: Game }) {
  return {
    '@context': CONTEXT,
    '@type': 'WebPage',
    name: page.game.title,
    description: page.description,
    url: `${siteConfig.url}${page.path}`,
    isPartOf: WEB_SITE,
    mainEntity: describeGame(page.game),
  }
}

interface CatalogPage {
  path: string
  description: string
  name: string
}

export function emulatorPageData(page: CatalogPage & { officialUrl: string | null }) {
  return {
    ...catalogPageData(page),
    mainEntity: {
      '@type': 'SoftwareApplication',
      name: page.name,
      applicationCategory: 'GameApplication',
      url: page.officialUrl ?? undefined,
    },
  }
}

export function devicePageData(page: CatalogPage) {
  return { ...catalogPageData(page), about: { '@type': 'Thing', name: page.name } }
}

function catalogPageData(page: CatalogPage) {
  return {
    '@context': CONTEXT,
    '@type': 'WebPage',
    name: page.name,
    description: page.description,
    url: `${siteConfig.url}${page.path}`,
    isPartOf: WEB_SITE,
  }
}

interface ReportReview {
  path: string
  game: Game
  emulatorName: string
  hardwareName: string
  authorName: string
  createdAt: Date
  notes: string | null
  /** 1 is the best. */
  performanceRank: number
}

export function reportReviewData(report: ReportReview) {
  return {
    '@context': CONTEXT,
    '@type': 'Review',
    url: `${siteConfig.url}${report.path}`,
    author: { '@type': 'Person', name: report.authorName },
    datePublished: report.createdAt.toISOString(),
    reviewBody: report.notes ?? undefined,
    reviewRating: {
      '@type': 'Rating',
      ratingValue: RATING_COUNT + 1 - report.performanceRank,
      bestRating: RATING_COUNT,
      worstRating: 1,
    },
    itemReviewed: describeGame(report.game),
    about: {
      '@type': 'Thing',
      name: `${report.game.title} on ${report.emulatorName}`,
      description: `Compatibility Report for ${report.game.title} in ${report.emulatorName} on ${report.hardwareName}`,
    },
  }
}

export function breadcrumbData(pages: { name: string; path: string }[]) {
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Home', path: '/' }, ...pages].map((page, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: { '@id': `${siteConfig.url}${page.path}`, name: page.name },
    })),
  }
}
