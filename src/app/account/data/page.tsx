import { type Metadata } from 'next'
import { DataExportPage } from './DataExportPage'

export const metadata: Metadata = {
  title: 'Download my data',
  description:
    'Download a copy of your EmuReady data: profile, compatibility reports, comments and votes.',
  robots: 'noindex, nofollow',
}

export default function Page() {
  return <DataExportPage />
}
