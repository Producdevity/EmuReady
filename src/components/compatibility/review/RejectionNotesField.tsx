'use client'

import { useId } from 'react'
import { Button, TextArea } from '@/components/ui'

const REJECTION_PRESETS = [
  'Spam',
  'Low effort',
  'Missing information',
  'Incorrect information',
  'Emulator version incorrect/missing',
] as const

interface Props {
  value: string
  onChange: (value: string) => void
}

export function RejectionNotesField(props: Props) {
  const id = useId()

  return (
    <div>
      <label htmlFor={id} className="mb-2 block font-medium">
        Rejection Notes (Optional)
      </label>
      <div className="mb-3 flex flex-wrap gap-2">
        {REJECTION_PRESETS.map((preset) => (
          <Button
            key={preset}
            variant="secondary"
            size="sm"
            aria-pressed={props.value === preset}
            onClick={() => props.onChange(props.value === preset ? '' : preset)}
          >
            {preset}
          </Button>
        ))}
      </div>
      <TextArea
        id={id}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        rows={4}
        placeholder="Reason for rejection..."
      />
    </div>
  )
}
