'use client'

import { useUser } from '@clerk/nextjs'
import { Edit3 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { api } from '@/lib/api'
import EditListingModal from './EditListingModal'

interface Props {
  listingId: string
  onSuccess?: () => void
}

function EditListingButton(props: Props) {
  const { user } = useUser()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const accessQuery = api.listings.canEdit.useQuery(
    { id: props.listingId },
    { enabled: Boolean(user), refetchOnWindowFocus: true },
  )

  if (!user || !accessQuery.data?.canEdit) return null

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        icon={Edit3}
        onClick={() => setIsModalOpen(true)}
        aria-label="Edit report"
      >
        <span className="hidden sm:inline">Edit</span>
      </Button>

      <EditListingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        listingId={props.listingId}
        access={accessQuery.data}
        onSuccess={props.onSuccess}
      />
    </>
  )
}

export default EditListingButton
