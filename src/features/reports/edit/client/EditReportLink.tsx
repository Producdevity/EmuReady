'use client'

import { Pencil } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { editReportHref } from '@/data/report-kinds'
import { type ListingType } from '@/schemas/common'
import { useReportEditAccess } from './useReportEditAccess'

interface Props {
  reportType: ListingType
  reportId: string
}

export function EditReportLink(props: Props) {
  const access = useReportEditAccess(props.reportType, props.reportId)
  if (!access?.canEdit) return null

  return (
    <Button asChild variant="secondary" size="sm" icon={Pencil}>
      <Link href={editReportHref(props.reportType, props.reportId)} aria-label="Edit report">
        Edit
      </Link>
    </Button>
  )
}
