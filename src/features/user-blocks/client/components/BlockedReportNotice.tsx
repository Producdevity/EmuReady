'use client'

import { Ban } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { useUserBlockActions } from '@/features/user-blocks/client/hooks/useUserBlockActions'
import { type BlockedContentErrorData } from '@/features/user-blocks/shared/constants'

interface Props {
  blocked: BlockedContentErrorData
  backHref: string
}

export function BlockedReportNotice(props: Props) {
  const actions = useUserBlockActions()
  const blockedUserId = props.blocked.blockedByViewer ? props.blocked.userId : null

  return (
    <div className="page-width flex flex-col items-center py-24 text-center">
      <Ban aria-hidden className="mb-4 size-9 text-soft" strokeWidth={1.75} />
      <h1 className="mb-2 text-title text-balance">
        {blockedUserId
          ? 'You blocked the author of this Compatibility Report'
          : 'This Compatibility Report is not available'}
      </h1>
      <p className="mb-6 text-soft">
        {blockedUserId
          ? 'Unblock them to see this Compatibility Report and its comments.'
          : 'It may have been removed or is hidden from you.'}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="secondary" asChild>
          <Link href={props.backHref}>Browse Compatibility Reports</Link>
        </Button>
        {blockedUserId && (
          <Button
            onClick={() => {
              actions.unblock({ id: blockedUserId, name: null }).catch(console.error)
            }}
            disabled={actions.isPending}
          >
            Unblock author
          </Button>
        )}
      </div>
    </div>
  )
}
