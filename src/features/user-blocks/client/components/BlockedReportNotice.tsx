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
    <div className="container mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <div className="mb-4 rounded-full bg-gray-100 p-3 text-gray-500 dark:bg-gray-800 dark:text-gray-400">
        <Ban className="h-6 w-6" />
      </div>
      <h1 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">
        {blockedUserId
          ? 'You blocked the author of this Compatibility Report'
          : 'This Compatibility Report is not available'}
      </h1>
      <p className="mb-6 text-gray-600 dark:text-gray-400">
        {blockedUserId
          ? 'Unblock them to see this Compatibility Report and its comments.'
          : 'It may have been removed or is hidden from you.'}
      </p>
      <div className="flex gap-3">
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
