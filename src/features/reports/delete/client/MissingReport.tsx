'use client'

import { notFound } from 'next/navigation'
import { type ReactNode } from 'react'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { AuthorDeletionMessage } from './AuthorDeletionMessage'

interface Props {
  reportType: ListingType
  reportId: string
  backHref: string
  skeleton: ReactNode
}

export function MissingReport(props: Props) {
  const router = props.reportType === 'handheld' ? api.listings : api.pcListings
  const noticeQuery = router.deletionNotice.useQuery({ id: props.reportId })

  if (noticeQuery.isPending) return props.skeleton
  if (!noticeQuery.data) return notFound()

  return <AuthorDeletionMessage notice={noticeQuery.data} backHref={props.backHref} />
}
