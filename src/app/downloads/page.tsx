import { DownloadsPage } from './DownloadsPage'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'EmuReady for Android',
  description: 'Download the EmuReady app for Android.',
}

export default function Page() {
  return <DownloadsPage />
}
