import { type Metadata } from 'next'
import { PageWithMetadata } from '@/components/seo/PageWithMetadata'
import { generatePageMetadata, SITE_TITLE, siteConfig } from '@/lib/seo/metadata'
import { organizationData, webSiteData } from '@/lib/seo/structured-data'
import HomePage from './home/HomePage'

export const metadata: Metadata = {
  ...generatePageMetadata('Check if a game runs on your device', siteConfig.description, '/'),
  title: { absolute: SITE_TITLE },
}

export default function Page() {
  return (
    <PageWithMetadata structuredData={[webSiteData(), organizationData()]}>
      <HomePage />
    </PageWithMetadata>
  )
}
