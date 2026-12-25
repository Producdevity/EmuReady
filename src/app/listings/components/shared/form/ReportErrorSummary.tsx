'use client'

import { TriangleAlert } from 'lucide-react'
import { useEffect, useEffectEvent, useRef } from 'react'
import { Button, Card } from '@/components/ui'
import { type ReportError } from './report-errors'

interface Props {
  errors: readonly ReportError[]
  /** Every new attempt to send the form shows the errors again, or goes to the only one. */
  submitCount: number
  onShowField: (name: string) => void
}

export function ReportErrorSummary(props: Props) {
  const summaryRef = useRef<HTMLDivElement>(null)

  const focusErrors = useEffectEvent(() => {
    const [first, ...others] = props.errors
    if (!first) return
    if (others.length > 0) summaryRef.current?.focus()
    else props.onShowField(first.name)
  })
  useEffect(() => {
    focusErrors()
  }, [props.submitCount])

  return (
    <div ref={summaryRef} role="alert" tabIndex={-1} className="rounded-card empty:hidden">
      {props.errors.length > 0 && (
        <Card>
          <h2 className="flex items-center gap-2.5 text-section text-danger">
            <TriangleAlert aria-hidden className="size-5 shrink-0" />
            The report is not complete
          </h2>
          <ul className="mt-2">
            {props.errors.map((error) => (
              <li key={error.name}>
                <Button
                  variant="link"
                  className="h-auto min-h-8 px-0 text-left font-normal whitespace-normal pointer-coarse:min-h-11"
                  onClick={() => props.onShowField(error.name)}
                >
                  {error.message}
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
