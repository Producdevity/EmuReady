import { type Metadata } from 'next'
import { generatePageMetadata } from '@/lib/seo/metadata'
import SwaggerPage from './SwaggerPage'

export const metadata: Metadata = generatePageMetadata(
  'Try the API',
  'Send requests to the EmuReady API from the browser and read the answers.',
  '/docs/api/swagger',
)

export default function Page() {
  return <SwaggerPage />
}
