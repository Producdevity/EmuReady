import { Gamepad2, Search } from 'lucide-react'
import { type SubmitEvent, useId, useState } from 'react'
import { Autocomplete, Button, Input } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'

const MIN_TITLE_LENGTH = 2

interface Props {
  title: string
  systemId: string | null
  systems: RouterOutput['systems']['get'] | undefined
  isSearching: boolean
  onSearch: (title: string, systemId: string) => void
}

export function GameSearchForm(props: Props) {
  const errorId = useId()
  const address = `${props.systemId}/${props.title}`
  const [draft, setDraft] = useState({ address, title: props.title, systemId: props.systemId })
  const [isSystemMissing, setIsSystemMissing] = useState(false)

  if (draft.address !== address) {
    setDraft({ address, title: props.title, systemId: props.systemId })
  }

  const title = draft.title.trim()

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    if (title.length < MIN_TITLE_LENGTH) return
    setIsSystemMissing(!draft.systemId)
    if (draft.systemId) props.onSearch(title, draft.systemId)
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex flex-wrap gap-3">
        <Autocomplete
          aria-label="System"
          aria-required
          aria-invalid={isSystemMissing}
          aria-describedby={isSystemMissing ? errorId : undefined}
          placeholder="Choose a system"
          searchPlaceholder="Search systems"
          leftIcon={<Gamepad2 className="size-4.5" />}
          options={props.systems ?? []}
          disabled={!props.systems}
          value={draft.systemId}
          onChange={(systemId) => {
            setDraft({ ...draft, systemId })
            setIsSystemMissing(false)
          }}
          className="w-full sm:w-64"
        />
        <Input
          type="search"
          aria-label="Game title"
          placeholder="Game title"
          leftIcon={<Search className="size-4.5" />}
          value={draft.title}
          onChange={(event) => setDraft({ ...draft, title: event.target.value })}
          className="min-w-0 flex-1 basis-48"
        />
        <Button
          type="submit"
          disabled={title.length < MIN_TITLE_LENGTH}
          isLoading={props.isSearching}
        >
          Search
        </Button>
      </div>
      {isSystemMissing && (
        <p id={errorId} role="alert" className="mt-2 text-sm text-danger">
          Choose a system first
        </p>
      )}
    </form>
  )
}
