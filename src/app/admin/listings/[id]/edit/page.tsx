import { auth } from '@clerk/nextjs/server'
import EditListingClientPage from './EditListingClientPage'

interface Props {
  params: Promise<{ id: string }>
}

export default async function Page(props: Props) {
  await auth.protect()
  const { id } = await props.params

  return <EditListingClientPage listingId={id} />
}
