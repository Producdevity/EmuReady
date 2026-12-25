import { type ComponentProps } from 'react'
import { Input } from '@/components/ui/form/Input'

interface Props extends ComponentProps<typeof Input> {
  listId: string
  isExpanded: boolean
  /** The option that Enter opens. */
  markedId: string | undefined
}

/** A text field with a list of links under it. The focus stays in the field. */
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
