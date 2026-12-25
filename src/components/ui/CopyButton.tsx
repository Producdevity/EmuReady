'use client'

import { Check, Copy, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from '@/lib/toast'
import { ms } from '@/utils/time'
import { Button } from './Button'
import { StableLabel } from './StableLabel'

const DONE_TIME = ms.seconds(1.8)

interface Props {
  label: string
  doneLabel: string
  getText: () => string
  icon?: LucideIcon
  className?: string
}

/** Says on the button itself that the text was copied. */
export function CopyButton(props: Props) {
  const [isDone, setIsDone] = useState(false)

  useEffect(() => {
    if (!isDone) return
    const timer = setTimeout(() => setIsDone(false), DONE_TIME)
    return () => clearTimeout(timer)
  }, [isDone])

  async function copy() {
    try {
      await navigator.clipboard.writeText(props.getText())
      setIsDone(true)
    } catch {
      toast.error('Your browser did not allow copying')
    }
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      icon={isDone ? Check : (props.icon ?? Copy)}
      onClick={() => void copy()}
      className={props.className}
    >
      <span aria-live="polite">
        <StableLabel
          label={isDone ? props.doneLabel : props.label}
          labels={[props.label, props.doneLabel]}
        />
      </span>
    </Button>
  )
}
