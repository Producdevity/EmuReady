'use client'

import { useUser } from '@clerk/nextjs'
import { Pencil } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { editReportHref } from '@/data/report-kinds'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'

interface Props {
  reportType: ListingType
  reportId: string
}

export function EditReportLink(props: Props) {
  const { user } = useUser()
  const router = props.reportType === 'handheld' ? api.listings : api.pcListings
  const accessQuery = router.canEdit.useQuery(
    { id: props.reportId },
    { enabled: Boolean(user), refetchOnWindowFocus: true },
  )

  if (!user || accessQuery.isError || !accessQuery.data?.canEdit) return null

  return (
    <Button asChild variant="secondary" size="sm" icon={Pencil}>
      <Link href={editReportHref(props.reportType, props.reportId)} aria-label="Edit report">
        Edit
      </Link>
    </Button>
  )
}
