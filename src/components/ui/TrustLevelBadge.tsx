'use client'

import { UserCheck, Users, Shield, Crown, Star, Award, type LucideIcon } from 'lucide-react'
import { type JSX } from 'react'
import { Badge } from '@/components/ui'
import {
  getTrustLevel,
  getNextTrustLevel,
  getProgressToNextLevel,
  type TrustLevel,
} from '@/lib/trust/config'
import { cn } from '@/lib/utils'

type TrustLevelName = TrustLevel['name']

const TRUST_LEVEL_ICONS: Record<TrustLevelName, LucideIcon> = {
  Newcomer: Users,
  Contributor: UserCheck,
  Trusted: Shield,
  'Trusted+': Award,
  'Trusted++': Crown,
  'Trusted+++': Star,
}

interface Props {
  trustScore?: number
  showProgress?: boolean
  className?: string
}

export function TrustLevelBadge(props: Props): JSX.Element {
  const trustScore = props.trustScore ?? 0
  const trustLevel = getTrustLevel(trustScore)
  const nextLevel = getNextTrustLevel(trustScore)
  const progress = getProgressToNextLevel(trustScore)

  const levelName = trustLevel.name
  const Icon = TRUST_LEVEL_ICONS[levelName]

  return (
    <div className={cn('flex flex-col gap-2', props.className)}>
      <Badge className="w-fit">
        <Icon aria-hidden />
        {levelName}
      </Badge>

      {props.showProgress && nextLevel && (
        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-center text-xs text-soft">
            <span>Progress to {nextLevel.name}</span>
            <span>{Math.round(Math.min(Math.max(progress, 0), 1) * 100)}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-well shadow-sunken">
            <div
              className="h-full rounded-full bg-fill"
              style={{ width: `${Math.min(Math.max(progress, 0), 1) * 100}%` }}
            />
          </div>
          <div className="text-xs text-soft">{nextLevel.minScore - trustScore} points needed</div>
        </div>
      )}
    </div>
  )
}
