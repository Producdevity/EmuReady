'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { ArrowRight, Loader2, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type SubmitEvent,
} from 'react'
import { Input } from '@/components/ui'
import { UI_CONSTANTS } from '@/data/constants'
import {
  GAME_SEARCH_MAX_LENGTH,
  GAME_SEARCH_MIN_LENGTH,
} from '@/features/games/search/shared/game-search.schemas'
import useDebouncedValue from '@/hooks/useDebouncedValue'
import { trackSearch } from '@/lib/analytics'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { GameSearchLink } from './GameSearchLink'
import { GameSearchRow } from './GameSearchRow'

interface Props {
  location: 'navbar' | 'home'
  /** `floating` opens the results over the page, `inline` pushes down what follows. */
  results: 'floating' | 'inline'
  focusOnMount?: boolean
  onNavigate?: () => void
  onDismiss?: () => void
  className?: string
  inputClassName?: string
}

export function GameSearchField(props: Props) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    if (props.focusOnMount) inputRef.current?.focus()
  }, [props.focusOnMount])

  const term = text.trim()
  const searchedTerm = useDebouncedValue(term, UI_CONSTANTS.DEBOUNCE_DELAY)
  const canSearch = term.length >= GAME_SEARCH_MIN_LENGTH
  const search = api.games.search.useQuery(
    { query: searchedTerm },
    {
      enabled: canSearch && searchedTerm.length >= GAME_SEARCH_MIN_LENGTH,
      placeholderData: keepPreviousData,
    },
  )

  const games = search.data ?? []
  const allResultsHref = `/games?search=${encodeURIComponent(term)}`
  const isSearching = canSearch && (term !== searchedTerm || search.isFetching)

  function finish() {
    trackSearch(term, props.location)
    setText('')
    setIsOpen(false)
    props.onNavigate?.()
  }

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    if (!term) return
    router.push(allResultsHref)
    finish()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      inputRef.current?.focus()
      setIsOpen(false)
      props.onDismiss?.()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const links = [...(formRef.current?.querySelectorAll('a') ?? [])]
      if (links.length === 0) return
      event.preventDefault()
      const stops = [inputRef.current, ...links]
      const step = event.key === 'ArrowDown' ? 1 : -1
      const current = stops.findIndex((stop) => stop === event.currentTarget)
      stops[(current + step + stops.length) % stops.length]?.focus()
    }
  }

  function handleBlur(event: FocusEvent<HTMLElement>) {
    if (formRef.current?.contains(event.relatedTarget)) return
    setIsOpen(false)
    if (!text) props.onDismiss?.()
  }

  function getStatus() {
    if (search.isError) return 'Search is not working right now. Please try again.'
    if (games.length > 0) return null
    return isSearching ? 'Searching...' : `No games found for "${term}"`
  }

  const linkHandlers = {
    // Safari does not focus a clicked link, so the field would lose the focus and close the results.
    onMouseDown: (event: MouseEvent) => event.preventDefault(),
    onClick: finish,
    onKeyDown: handleKeyDown,
    onBlur: handleBlur,
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className={cn('relative', props.className)}>
      <Input
        ref={inputRef}
        type="search"
        aria-label="Search games"
        placeholder="Search games..."
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        maxLength={GAME_SEARCH_MAX_LENGTH}
        value={text}
        onFocus={() => setIsOpen(true)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onChange={(event) => {
          setText(event.target.value)
          setIsOpen(true)
        }}
        leftIcon={
          isSearching ? <Loader2 className="size-5 animate-spin" /> : <Search className="size-5" />
        }
        inputClassName={props.inputClassName}
      />

      {isOpen && canSearch && (
        <div
          className={cn(
            'mt-2 overflow-y-auto rounded-xl border border-gray-200 bg-white p-2 shadow-2xl dark:border-gray-700 dark:bg-gray-800',
            props.results === 'floating' &&
              'absolute top-full left-1/2 z-50 max-h-[min(32rem,70vh)] w-full min-w-88 -translate-x-1/2',
          )}
        >
          <output className="block p-2 text-left text-sm text-gray-600 empty:hidden dark:text-gray-300">
            {getStatus()}
          </output>
          <ul aria-label="Games" aria-busy={isSearching}>
            {games.map((game) => (
              <li key={game.id}>
                <GameSearchLink href={`/games/${game.id}`} {...linkHandlers}>
                  <GameSearchRow game={game} />
                </GameSearchLink>
              </li>
            ))}
          </ul>
          <GameSearchLink
            href={allResultsHref}
            className="mt-1 min-h-11 justify-between px-3 text-sm font-semibold text-blue-600 dark:text-blue-400"
            {...linkHandlers}
          >
            <span className="truncate">See all results for &quot;{term}&quot;</span>
            <ArrowRight className="size-4 shrink-0" />
          </GameSearchLink>
        </div>
      )}
    </form>
  )
}
