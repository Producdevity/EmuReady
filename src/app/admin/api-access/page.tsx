import { auth } from '@clerk/nextjs/server'
import ApiAccessClientPage from './ApiAccessClientPage'

export default async function ApiAccessPage() {
  await auth.protect()
  return <ApiAccessClientPage />
}
