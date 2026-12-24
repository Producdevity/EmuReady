'use client'

import { motion, AnimatePresence } from 'framer-motion'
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
      <AnimatePresence mode="wait">
        <motion.div
          key={showTranslated ? 'translated' : 'original'}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {displayedContent?.trim() ? (
            <MarkdownRenderer
              content={displayedContent}
              className={props.className}
              fallbackToPlainText={props.preserveWhitespace}
            />
          ) : null}
        </motion.div>
      </AnimatePresence>

      {showTranslationOption && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2, delay: 0.1 }}
          className="mt-2"
        >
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

          {showTranslated && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-1 text-xs text-soft"
            >
              {getTranslationInfo()}
            </motion.div>
          )}
        </motion.div>
      )}
    </div>
  )
}
