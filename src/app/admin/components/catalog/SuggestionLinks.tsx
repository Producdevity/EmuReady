import { Button } from '@/components/ui'

interface Props {
  /** Names the group for screen readers. */
  label: string
  suggestions: readonly string[]
  onPick: (suggestion: string) => void
}

/** Common answers under a text field. */
export function SuggestionLinks(props: Props) {
  return (
    <ul aria-label={props.label} className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
      {props.suggestions.map((suggestion) => (
        <li key={suggestion}>
          <Button
            variant="link"
            className="h-7 rounded-md px-0 text-sm"
            onClick={() => props.onPick(suggestion)}
          >
            {suggestion}
          </Button>
        </li>
      ))}
    </ul>
  )
}
