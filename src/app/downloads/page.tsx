import { generatePageMetadata } from '@/lib/seo/metadata'
import { DownloadsPage } from './DownloadsPage'
import type { Metadata } from 'next'

export const metadata: Metadata = generatePageMetadata(
  'Android app',
  'Download the EmuReady app for Android and see how games run on your device.',
  '/downloads',
)

export default function Page() {
  return <DownloadsPage />
}
