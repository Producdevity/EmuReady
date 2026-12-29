import { type ComponentProps } from 'react'
import { Input } from '@/components/ui/form/Input'

interface Props extends ComponentProps<typeof Input> {
  listId: string
  isExpanded: boolean
  markedId: string | undefined
}

export function SuggestionInput(props: Props) {
  const { listId, isExpanded, markedId, ...inputProps } = props

  return (
    <Input
      autoComplete="off"
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
      {...inputProps}
      role="combobox"
      aria-expanded={isExpanded}
      aria-controls={listId}
      aria-activedescendant={markedId}
      aria-autocomplete="list"
    />
  )
}
