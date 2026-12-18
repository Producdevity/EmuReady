import { auth } from '@clerk/nextjs/server'
import { Suspense } from 'react'
import EditPcListingClientPage from './EditPcListingClientPage'

interface Props {
  params: Promise<{ id: string }>
}

export default function EditPcListingPage(props: Props) {
  return (
    <Suspense fallback={<div className="container mx-auto px-4 py-8">Loading report...</div>}>
      <EditPcListingPageContent params={props.params} />
    </Suspense>
  )
}

async function EditPcListingPageContent(props: Props) {
  await auth.protect()
  const params = await props.params

  return <EditPcListingClientPage pcListingId={params.id} />
}
