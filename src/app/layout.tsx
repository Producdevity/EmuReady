import './globals.css'
import { type Metadata, type Viewport } from 'next'
import { Suspense, type PropsWithChildren } from 'react'
import AnalyticsUserTracker from '@/components/AnalyticsUserTracker'
import OpenInAppBar from '@/components/app/OpenInAppBar'
import OpenInAppBarScript from '@/components/app/OpenInAppBarScript'
import { BrowserDevicesToAccount } from '@/components/BrowserDevicesToAccount'
import { ButtonStyleScript } from '@/components/ButtonStyleScript'
import { ConnectionNotice } from '@/components/ConnectionNotice'
import ConsentSync from '@/components/ConsentSync'
import CookieConsent from '@/components/CookieConsent'
import Footer from '@/components/footer/Footer'
import GoogleTag from '@/components/GoogleTag'
import { AccountCheck } from '@/components/header/AccountCheck'
import { Header } from '@/components/header/Header'
import PageViewTracker from '@/components/PageViewTracker'
import Providers from '@/components/Providers'
import KofiWidget from '@/components/ui/KofiWidget'
import { Toaster } from '@/components/ui/Toaster'
import { env } from '@/lib/env'
import { defaultMetadata } from '@/lib/seo/metadata'
import { ClerkBoundary } from './ClerkBoundary'
import { hostGrotesk } from './fonts'
import Main from './Main'
import ServiceWorkerRegistrar from './ServiceWorkerRegistrar'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e9edf3' },
    { media: '(prefers-color-scheme: dark)', color: '#1b1f27' },
  ],
}

export const metadata: Metadata = defaultMetadata

export default function RootLayout(props: PropsWithChildren) {
  return (
    <html lang="en" className={hostGrotesk.variable} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col wrap-break-word antialiased">
        <ButtonStyleScript />
        <AccountCheck />
        {env.ENABLE_ANALYTICS && env.GA_ID && (
          <>
            <GoogleTag />
            <Suspense fallback={null}>
              <PageViewTracker />
            </Suspense>
          </>
        )}
        <OpenInAppBarScript />
        <ConsentSync />
        <ServiceWorkerRegistrar enabled={env.ENABLE_SW} />
        <ClerkBoundary>
          <Providers>
            <Toaster />
            <ConnectionNotice />
            <BrowserDevicesToAccount />
            <CookieConsent promptForChoice={env.ENABLE_ANALYTICS && !env.DISABLE_COOKIE_BANNER} />
            <Header />
            <Main>
              <Suspense fallback={null}>
                <OpenInAppBar />
              </Suspense>
              {props.children}
            </Main>
            <Footer />
            {env.ENABLE_ANALYTICS && env.GA_ID && (
              <Suspense fallback={null}>
                <AnalyticsUserTracker />
              </Suspense>
            )}
          </Providers>
          {env.ENABLE_KOFI_WIDGET && <KofiWidget />}
        </ClerkBoundary>
      </body>
    </html>
  )
}
