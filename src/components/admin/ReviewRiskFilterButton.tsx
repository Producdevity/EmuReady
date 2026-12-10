'use client'

import { ShieldAlert } from 'lucide-react'
import { Toggle } from '@/components/ui'
import { cn } from '@/lib/utils'

interface Props {
  isActive: boolean
  onToggle: () => void
}

export function ReviewRiskFilterButton(props: Props) {
  return (
    <Toggle
      size="sm"
      checked={props.isActive}
      onChange={props.onToggle}
      label={
        <span className="inline-flex items-center gap-1.5">
          <ShieldAlert
            className={cn('size-4', props.isActive ? 'text-amber-500' : 'text-muted-foreground')}
            aria-hidden="true"
          />
          Risk only
        </span>
      }
    />
  )
}
