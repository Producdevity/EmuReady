import { auth } from '@clerk/nextjs/server'
import DeveloperApiAccessClientPage from './DeveloperApiAccessClientPage'

export default async function DeveloperApiAccessPage() {
  await auth.protect()
  return <DeveloperApiAccessClientPage />
}
