'use client'

import { Shield, User } from 'lucide-react'
import { Tooltip, TooltipTrigger, TooltipContent, LocalizedDate } from '@/components/ui'
import { cn } from '@/lib/utils'
import { useLocalizedDate } from '@/utils/date'
import { formatCountLabel } from '@/utils/text'

interface VerificationData {
  id: string
  verifiedAt: Date | string
  notes?: string | null
  developer: {
    id: string
    name: string | null
  }
}

interface Props {
  verifications: VerificationData[]
  className?: string
  size?: 'sm' | 'md'
  showText?: boolean
  showTooltip?: boolean
}

export function ListingVerificationBadge(props: Props) {
  const { formatTimeAgo } = useLocalizedDate()
  const size = props.size ?? 'md'
  const showText = props.showText ?? false
  const showTooltip = props.showTooltip ?? true

  if (!props.verifications || props.verifications.length === 0) return null

  const verificationCount = props.verifications.length
  const latestVerification = props.verifications[0]
  const title = verificationCount > 1 ? 'Verified by Developers' : 'Verified by Developer'

  const ariaLabel = `Verified by ${formatCountLabel('developer', verificationCount)}. Last verified ${formatTimeAgo(latestVerification.verifiedAt)} by ${latestVerification.developer.name ?? 'Unknown Developer'}`

  const badgeContent = (
    <output
      className={cn(
        'inline-flex items-center gap-1',
        size === 'sm' ? 'text-xs' : 'text-sm',
        props.className,
      )}
      aria-label={ariaLabel}
    >
      <Shield className={cn('text-success', size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4')} />
      {showText && <span className="font-medium text-success">{title}</span>}
      {verificationCount > 1 && (
        <span
          className={cn(
            'rounded-full bg-well px-1.5 py-0.5 font-bold text-success',
            size === 'sm' ? 'text-xs min-w-[16px] h-4' : 'text-xs min-w-[18px] h-5',
          )}
        >
          {verificationCount}
        </span>
      )}
    </output>
  )

  if (!showTooltip) {
    return badgeContent
  }

  const tooltipContent = (
    <div className="space-y-2">
      <div className="font-semibold">{title}</div>
      {props.verifications.slice(0, 3).map((verification) => (
        <div key={verification.id} className="flex items-center gap-2 text-sm">
          <User className="w-3 h-3 opacity-70" />
          <span>{verification.developer.name ?? 'Unknown Developer'}</span>
          <span className="opacity-70">
            <LocalizedDate date={verification.verifiedAt} format="date" />
          </span>
        </div>
      ))}
      {verificationCount > 3 && (
        <div className="text-xs opacity-70">
          {`+${formatCountLabel('more verification', verificationCount - 3)}`}
        </div>
      )}
      {latestVerification.notes && (
        <div className="border-t border-current/20 pt-2 text-sm">
          &#34;{latestVerification.notes}&#34;
        </div>
      )}
    </div>
  )

  return (
    <Tooltip>
      <TooltipTrigger asChild>{badgeContent}</TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        {tooltipContent}
      </TooltipContent>
    </Tooltip>
  )
}
