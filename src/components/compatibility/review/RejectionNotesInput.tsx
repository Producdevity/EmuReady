'use client'

import { Badge, TextArea } from '@/components/ui'

const REJECTION_PRESETS = [
  'Spam',
  'Low effort',
  'Missing information',
  'Incorrect information',
  'Emulator version incorrect/missing',
] as const

interface Props {
  id: string
  value: string
  onChange: (value: string) => void
}

export function RejectionNotesInput(props: Props) {
  return (
    <div>
      <label
        htmlFor={props.id}
        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
      >
        Rejection Notes (Optional)
      </label>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {REJECTION_PRESETS.map((preset) => (
          <Badge
            key={preset}
            variant={props.value === preset ? 'primary' : 'default'}
            size="sm"
            pill
            onClick={() => props.onChange(props.value === preset ? '' : preset)}
            className="transition-colors"
          >
            {preset}
          </Badge>
        ))}
      </div>
      <TextArea
        id={props.id}
        value={props.value}
        onChange={(ev) => props.onChange(ev.target.value)}
        rows={4}
        placeholder="Reason for rejection..."
      />
    </div>
  )
}
