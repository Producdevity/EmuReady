'use client'

import { Languages, Earth, Globe } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui'
import { useTranslation } from '@/hooks/useTranslation'
import { MarkdownRenderer } from './MarkdownRenderer'

interface Props {
  content: string
  className?: string
  preserveWhitespace?: boolean
}

export function TranslatableMarkdown(props: Props) {
  const [containerElement, setContainerElement] = useState<HTMLDivElement | null>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    if (!containerElement || isVisible) return

    if (typeof IntersectionObserver === 'undefined') {
      let didCancel = false
      queueMicrotask(() => {
        if (!didCancel) setIsVisible(true)
      })
      return () => {
        didCancel = true
      }
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setIsVisible(true)
        observer.disconnect()
      },
      { rootMargin: '200px' },
    )

    observer.observe(containerElement)
    return () => observer.disconnect()
  }, [containerElement, isVisible])

  const {
    displayedContent,
    showTranslated,
    isTranslating,
    showTranslationOption,
    toggleTranslation,
    getButtonLabel,
    getTranslationInfo,
  } = useTranslation(props.content, { enabled: isVisible })

  const ButtonIcon = isTranslating ? Languages : showTranslated ? Globe : Earth

  if (!props.content?.trim()) return null

  return (
    <div ref={setContainerElement} className="relative">
      <div
        key={showTranslated ? 'translated' : 'original'}
        className="transition-[opacity,translate] duration-200 ease-out starting:translate-y-2.5 starting:opacity-0"
      >
        {displayedContent?.trim() ? (
          <MarkdownRenderer
            content={displayedContent}
            className={props.className}
            fallbackToPlainText={props.preserveWhitespace}
          />
        ) : null}
      </div>

      {showTranslationOption && (
        <div className="mt-2 transition-opacity duration-200 starting:opacity-0">
          <Button
            variant="ghost"
            size="sm"
            icon={ButtonIcon}
            onClick={toggleTranslation}
            disabled={isTranslating}
            className="-ml-3.5"
          >
            {getButtonLabel()}
          </Button>

          {showTranslated && <div className="mt-1 text-xs text-soft">{getTranslationInfo()}</div>}
        </div>
      )}
    </div>
  )
}
