import { type Metadata } from 'next'
import { IOS_APP } from '@/lib/app-links'

const appName = 'EmuReady'
const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.emuready.com'
const appDescription =
  'Compatibility Reports from players show how games run in emulators on handhelds, phones and PCs.'

export const siteConfig = {
  name: appName,
  url: appUrl,
  description: appDescription,
  creator: 'Producdevity',
  keywords: [
    'emulator',
    'emulation',
    'game compatibility',
    'retro gaming',
    'android emulator',
    'emulation on android',
    'Steam Deck Emulation',
    'ROG Ally Emulation',
    'pc emulator',
    'game settings',
    'performance',
    'gaming',
    'compatibility database',
    'Eden emulator',
    'Dolphin emulator',
    'Winlator emulator',
  ],
  authors: [{ name: 'Producdevity', url: appUrl }],
} as const

/** What the site is, for the home page and for previews of pages without their own text. */
export const SITE_TITLE = `${siteConfig.name} - Check if a game runs on your device`

const SITE_IMAGE = {
  url: `${siteConfig.url}/og-image.png`,
  width: 1200,
  height: 630,
  alt: `${siteConfig.name}, Compatibility Reports for handhelds, phones and PCs`,
  type: 'image/png',
}

/** A page's own preview takes the place of the default one as a whole, so both start from these. */
const SHARED_OPEN_GRAPH = {
  type: 'website',
  locale: 'en_US',
  siteName: siteConfig.name,
} as const
const SHARED_TWITTER = { card: 'summary_large_image', creator: '@producdevity' } as const

/** Follows the user's name in profile titles; analytics uses it to keep names out of page titles. */
export const USER_PROFILE_TITLE = 'User Profile'

export const defaultMetadata: Metadata = {
  applicationName: siteConfig.name,
  metadataBase: new URL(siteConfig.url),
  itunes: { appId: IOS_APP.storeId, appArgument: siteConfig.url },
  title: {
    template: `%s | ${siteConfig.name}`,
    default: siteConfig.name,
  },
  description: siteConfig.description,
  keywords: [...siteConfig.keywords],
  authors: [...siteConfig.authors],
  creator: siteConfig.creator,
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: SITE_TITLE,
    description: siteConfig.description,
    images: [SITE_IMAGE],
  },
  twitter: {
    ...SHARED_TWITTER,
    title: SITE_TITLE,
    description: siteConfig.description,
    images: [SITE_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: siteConfig.name,
  },
  icons: {
    icon: [
      { url: '/favicon/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [
      {
        url: '/favicon/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  },
}

export function generatePageMetadata(
  title: string,
  description: string,
  path: string,
  image?: string | null,
): Metadata {
  const url = `${siteConfig.url}${path}`
  const previewTitle = `${title} | ${siteConfig.name}`

  return {
    title,
    description,
    openGraph: {
      ...SHARED_OPEN_GRAPH,
      title: previewTitle,
      description,
      url,
      images: [image ? { url: image, alt: title } : SITE_IMAGE],
    },
    twitter: {
      ...SHARED_TWITTER,
      title: previewTitle,
      description,
      images: [image ?? SITE_IMAGE.url],
    },
    alternates: { canonical: url },
    itunes: { appId: IOS_APP.storeId, appArgument: url },
  }
}
