'use client'

import { useState } from 'react'
import { Button, Card, Section, TranslatableMarkdown } from '@/components/ui'
import { cn } from '@/lib/utils'

const LONG_NOTE_LENGTH = 420
const LONG_NOTE_LINES = 9

function isLongNote(note: string): boolean {
  return note.length > LONG_NOTE_LENGTH || note.split('\n').length > LONG_NOTE_LINES
}

interface Props {
  note: string
}

export function ReportNote(props: Props) {
  const [isExpanded, setIsExpanded] = useState(false)
  const isLong = isLongNote(props.note)

  return (
    <Section title="Note">
      <Card>
        <div
          className={cn(
            isLong && !isExpanded && 'max-h-56 overflow-hidden mask-b-from-60% mask-b-to-100%',
          )}
        >
          <TranslatableMarkdown content={props.note} preserveWhitespace />
        </div>
        {isLong && (
          <Button
            variant="link"
            className="mt-2 h-10 px-0"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? 'Show less' : 'Show full note'}
          </Button>
        )}
      </Card>
    </Section>
  )
}
