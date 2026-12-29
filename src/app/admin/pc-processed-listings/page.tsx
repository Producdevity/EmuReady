import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function PcProcessedListingsPage(props: Props) {
  await auth.protect()
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(await props.searchParams)) {
    for (const item of [value ?? []].flat()) params.append(name, item)
  }
  params.set('type', 'pc')
  redirect(`${ADMIN_ROUTES.PROCESSED_LISTINGS}?${params}`)
}
