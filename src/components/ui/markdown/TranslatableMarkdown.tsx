'use client'

import { useTranslation } from '@/hooks/useTranslation'
import { useWasSeen } from '@/hooks/useWasSeen'
import { TranslateButton } from './TranslateButton'
import { TranslatedMarkdown } from './TranslatedMarkdown'

interface Props {
  content: string
  className?: string
  preserveWhitespace?: boolean
}

export function TranslatableMarkdown(props: Props) {
  const { ref, wasSeen } = useWasSeen('200px')
  const translation = useTranslation(props.content, { enabled: wasSeen })

  if (!props.content?.trim()) return null

  return (
    <div ref={ref} className="relative">
      <TranslatedMarkdown
        translation={translation}
        className={props.className}
        preserveWhitespace={props.preserveWhitespace}
      />
      {translation.showTranslationOption && (
        <div className="mt-2 transition-opacity duration-200 starting:opacity-0">
          <TranslateButton translation={translation} className="-ml-3.5" />
          {translation.showTranslated && (
            <div className="mt-1 text-xs text-soft">{translation.getTranslationInfo()}</div>
          )}
        </div>
      )}
    </div>
  )
}
