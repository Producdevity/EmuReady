import { type Metadata } from 'next'
import { generatePageMetadata } from '@/lib/seo/metadata'
import NotificationsPage from './NotificationsPage'

export const metadata: Metadata = {
  ...generatePageMetadata(
    'Notifications',
    'Votes, comments, new reports and other news for you on EmuReady.',
    '/notifications',
  ),
  robots: { index: false },
}

export default function Page() {
  return <NotificationsPage />
}
