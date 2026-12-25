'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { Button, Card, Section, TranslatableMarkdown } from '@/components/ui'
import { cn } from '@/lib/utils'

const SHORT_NOTE_HEIGHT = 128

interface Props {
  note: string
}

export function ReportNote(props: Props) {
  const text = useRef<HTMLDivElement>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isLong, setIsLong] = useState(false)

  useLayoutEffect(() => {
    const element = text.current
    if (!element) return

    const measure = () => setIsLong(element.offsetHeight > SHORT_NOTE_HEIGHT)
    measure()
    if (typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <Section title="Note">
      <Card>
        <div
          className={cn(
            'print:max-h-none!',
            !isExpanded &&
              isLong &&
              'overflow-hidden mask-b-from-70% mask-b-to-100% print:mask-none',
          )}
          style={{ maxHeight: isExpanded ? undefined : SHORT_NOTE_HEIGHT }}
        >
          <div ref={text} className="flow-root">
            <TranslatableMarkdown content={props.note} preserveWhitespace />
          </div>
        </div>
        {isLong && (
          <Button
            variant="link"
            className="mt-1 h-10 px-0"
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
