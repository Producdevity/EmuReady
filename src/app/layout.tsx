import './globals.css'
import { type Metadata, type Viewport } from 'next'
import { Inter } from 'next/font/google'
import { Suspense, type PropsWithChildren } from 'react'
import { Toaster } from 'sonner'
import AnalyticsUserTracker from '@/components/AnalyticsUserTracker'
import OpenInAppBar from '@/components/app/OpenInAppBar'
import OpenInAppBarScript from '@/components/app/OpenInAppBarScript'
import ConsentSync from '@/components/ConsentSync'
import CookieConsent from '@/components/CookieConsent'
import Footer from '@/components/footer/Footer'
import GoogleTag from '@/components/GoogleTag'
import Navbar from '@/components/navbar/Navbar'
import PageViewTracker from '@/components/PageViewTracker'
import Providers from '@/components/Providers'
import KofiWidget from '@/components/ui/KofiWidget'
import { env } from '@/lib/env'
import { defaultMetadata } from '@/lib/seo/metadata'
import { cn } from '@/lib/utils'
import { ClerkBoundary } from './ClerkBoundary'
import Main from './Main'
import ServiceWorkerRegistrar from './ServiceWorkerRegistrar'

const inter = Inter({ subsets: ['latin'] })

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

export const metadata: Metadata = defaultMetadata

export default function RootLayout(props: PropsWithChildren) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={cn(inter.className, 'min-h-screen bg-background font-sans antialiased')}>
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
            <Toaster richColors closeButton toastOptions={{ className: 'pointer-events-auto' }} />
            <CookieConsent promptForChoice={env.ENABLE_ANALYTICS && !env.DISABLE_COOKIE_BANNER} />
            <div className="flex flex-col min-h-screen bg-background text-foreground">
              <Suspense fallback={null}>
                <Navbar />
              </Suspense>
              <Main>
                <Suspense fallback={null}>
                  <OpenInAppBar />
                </Suspense>
                {props.children}
              </Main>
              <Footer />
            </div>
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
