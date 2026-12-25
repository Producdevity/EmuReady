'use client'

import Link from 'next/link'
import { Button, NoticePage } from '@/components/ui'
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
    <NoticePage
      title={
        blockedUserId
          ? 'You blocked the author of this Compatibility Report'
          : 'This Compatibility Report is not available'
      }
      detail={
        blockedUserId
          ? 'Unblock them to see this Compatibility Report and its comments.'
          : 'It may have been removed or is hidden from you.'
      }
    >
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
      <Button variant="secondary" asChild>
        <Link href={props.backHref}>Browse Compatibility Reports</Link>
      </Button>
    </NoticePage>
  )
}
