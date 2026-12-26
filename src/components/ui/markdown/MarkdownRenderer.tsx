'use client'

import { lazy, Suspense } from 'react'
import useMounted from '@/hooks/useMounted'
import { cn } from '@/lib/utils'
import { hasMarkdownSyntax } from '@/utils/markdown-syntax'
import { MARKDOWN_PROSE_CLASSES } from './markdownProseClasses'
import { PlainMarkdown } from './PlainMarkdown'

const ParsedMarkdown = lazy(() =>
  import('./ParsedMarkdown').catch(() => ({ default: PlainMarkdown })),
)

interface Props {
  content: string
  className?: string
  fallbackToPlainText?: boolean
}

/** Loads the parser only in the browser, for a text that needs it. Until then the text shows as it was written. */
export function MarkdownRenderer(props: Props) {
  const isMounted = useMounted()
  const text = {
    content: props.content,
    className: cn(...MARKDOWN_PROSE_CLASSES, props.className),
  }

  if (!isMounted || (props.fallbackToPlainText && !hasMarkdownSyntax(props.content))) {
    return <PlainMarkdown {...text} />
  }

  return (
    <Suspense fallback={<PlainMarkdown {...text} />}>
      <ParsedMarkdown {...text} />
    </Suspense>
  )
}
