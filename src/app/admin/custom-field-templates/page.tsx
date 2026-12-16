import { auth } from '@clerk/nextjs/server'
import CustomFieldTemplatesClientPage from './CustomFieldTemplatesClientPage'

export default async function CustomFieldTemplatesPage() {
  await auth.protect()
  return <CustomFieldTemplatesClientPage />
}
