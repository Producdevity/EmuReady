import { type Metadata } from 'next'
import { DeleteAccountPage } from './DeleteAccountPage'

export const metadata: Metadata = {
  title: 'Delete account',
  description: 'What happens when you delete your EmuReady account, and how to do it.',
  robots: 'noindex, nofollow',
}

export default function Page() {
  return <DeleteAccountPage />
}
