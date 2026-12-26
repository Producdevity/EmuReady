import { Languages } from 'lucide-react'
import { Button } from '@/components/ui'
import { type Translation } from '@/hooks/useTranslation'

interface Props {
  translation: Translation
  className?: string
}

/** Only shows for text in another language. */
export function TranslateButton(props: Props) {
  const { translation } = props
  if (!translation.showTranslationOption) return null

  return (
    <Button
      variant="ghost"
      size="sm"
      icon={Languages}
      onClick={translation.toggleTranslation}
      isBusy={translation.isTranslating}
      className={props.className}
    >
      {translation.getButtonLabel()}
    </Button>
  )
}
