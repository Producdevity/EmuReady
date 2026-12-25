'use client'

import { Button, LocalizedDate } from '@/components/ui'

interface Props {
  /** The hardware and the emulator. */
  title: string
  detail: string
  reportDate: Date
  onChange: () => void
}

/** What was taken over from the last report, in one line. */
export function ReportSetup(props: Props) {
  return (
    <div className="flex items-center gap-4 border-t pt-4.5">
      <div className="min-w-0 flex-1">
        <p className="font-semibold wrap-anywhere">{props.title}</p>
        <p className="text-sm text-soft">
          {props.detail && <span>{`${props.detail}. `}</span>}
          <span>
            From your report of <LocalizedDate date={props.reportDate} format="date" />.
          </span>
        </p>
      </div>
      <Button
        variant="secondary"
        size="sm"
        aria-label="Change the hardware or the emulator"
        onClick={props.onChange}
      >
        Change
      </Button>
    </div>
  )
}
