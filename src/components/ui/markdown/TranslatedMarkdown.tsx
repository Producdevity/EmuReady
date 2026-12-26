import { type Translation } from '@/hooks/useTranslation'
import { MarkdownRenderer } from './MarkdownRenderer'

interface Props {
  translation: Translation
  className?: string
  preserveWhitespace?: boolean
}

export function TranslatedMarkdown(props: Props) {
  const { displayedContent, showTranslated } = props.translation

  return (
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
  )
}
