'use client'

import { useUser } from '@clerk/nextjs'
import { Bell, BellOff } from 'lucide-react'
import { Button } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'
import getErrorMessage from '@/utils/getErrorMessage'

interface Props {
  reportType: ListingType
  reportId: string
}

/** Shown to people who can get notifications about this report. */
export function ReportMuteButton(props: Props) {
  const { user } = useUser()
  const utils = api.useUtils()
  const target = { kind: props.reportType, reportId: props.reportId }
  const muteQuery = api.reportMute.get.useQuery(target, { enabled: Boolean(user) })

  const muteMutation = api.reportMute.set.useMutation({
    onMutate: () => utils.reportMute.get.cancel(target),
    onSuccess: ({ muted }) => utils.reportMute.get.setData(target, { muted, canMute: true }),
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  if (!user || !muteQuery.data?.canMute) return null

  const muted = muteMutation.isPending ? muteMutation.variables.muted : muteQuery.data.muted

  return (
    <Button
      variant="outline"
      size="sm"
      icon={muted ? Bell : BellOff}
      disabled={muteMutation.isPending}
      onClick={() => muteMutation.mutate({ ...target, muted: !muted })}
    >
      {muted ? 'Unmute notifications' : 'Mute notifications'}
    </Button>
  )
}
