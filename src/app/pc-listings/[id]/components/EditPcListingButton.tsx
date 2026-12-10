'use client'

import { useUser } from '@clerk/nextjs'
import { Edit3 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { api } from '@/lib/api'
import EditPcListingModal from './EditPcListingModal'

interface Props {
  pcListingId: string
  onSuccess?: () => void
}

function EditPcListingButton(props: Props) {
  const { user } = useUser()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const accessQuery = api.pcListings.canEdit.useQuery(
    { id: props.pcListingId },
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

      <EditPcListingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        pcListingId={props.pcListingId}
        access={accessQuery.data}
        onSuccess={props.onSuccess}
      />
    </>
  )
}

export default EditPcListingButton
