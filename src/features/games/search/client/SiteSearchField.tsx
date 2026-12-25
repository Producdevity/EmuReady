'use client'

import { ArrowRight, Loader2, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import {
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type SubmitEvent,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { EmulatorLogo } from '@/components/icons'
import { SuggestionInput } from '@/components/ui/form/combobox/SuggestionInput'
import {
  getSuggestionId,
  SuggestionList,
  type SuggestionSection,
} from '@/components/ui/form/combobox/SuggestionList'
import { GAME_SEARCH_MAX_LENGTH } from '@/features/games/search/shared/game-search.schemas'
import { trackSearch } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import { deviceHref, emulatorHref } from '@/utils/catalog-address'
import { brandedName } from '@/utils/hardware-label'
import { getSystemsLabel } from '@/utils/systems-label'
import { GameSearchRow } from './GameSearchRow'
import { SearchNameRow } from './SearchNameRow'
import { useSiteSearch } from './useSiteSearch'

export const SITE_SEARCH_LABEL = 'Search games, devices and emulators'
export const SITE_SEARCH_PLACEHOLDER = 'Search games, devices, emulators'

interface Props {
  location: 'navbar' | 'home' | 'not_found'
  /** `floating` opens the results over the page, `inline` under the field in a dialog. */
  results: 'floating' | 'inline'
  rightIcon?: ReactNode
  ref?: Ref<HTMLInputElement>
  focusOnMount?: boolean
  onNavigate?: () => void
  onEscape?: () => void
  className?: string
  inputClassName?: string
}

export function SiteSearchField(props: Props) {
  const router = useRouter()
  const listId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [marked, setMarked] = useState(0)

  useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
    props.ref,
    () => inputRef.current,
  )

  useEffect(() => {
    if (props.focusOnMount) inputRef.current?.focus()
  }, [props.focusOnMount])

  const term = text.trim()
  const search = useSiteSearch(term)
  const { games, gameCount, devices, emulators, isSearching } = search
  const sections: SuggestionSection[] = [
    {
      title:
        gameCount > games.length
          ? `Games, ${games.length} of ${gameCount.toLocaleString('en')}`
          : 'Games',
      rows: games.map((game) => ({
        href: `/games/${game.id}`,
        content: <GameSearchRow game={game} />,
      })),
    },
    {
      title: 'Devices',
      rows: devices.map((device) => ({
        href: deviceHref(device),
        content: (
          <SearchNameRow
            name={brandedName(device)}
            detail={device.soc?.name}
            reportCount={device._count.listings}
          />
        ),
      })),
    },
    {
      title: 'Emulators',
      rows: emulators.map((emulator) => ({
        href: emulatorHref(emulator),
        content: (
          <SearchNameRow
            picture={<EmulatorLogo name={emulator.name} logo={emulator.logo} />}
            name={emulator.name}
            detail={getSystemsLabel(emulator.systems.map((system) => system.name))}
            reportCount={emulator._count.listings}
          />
        ),
      })),
    },
  ].filter((section) => section.rows.length > 0)

  const allGamesHref = `/games?search=${encodeURIComponent(term)}&listingFilter=all`
  const hasMoreGames = gameCount > games.length
  const hrefs = [
    ...sections.flatMap((section) => section.rows.map((row) => row.href)),
    ...(hasMoreGames ? [allGamesHref] : []),
  ]
  const hasList = isOpen && search.canSearch
  const markedHref = hasList && !search.isOutdated ? hrefs[marked] : undefined

  function finish() {
    trackSearch(term, props.location)
    setText('')
    setIsOpen(false)
    setMarked(0)
    props.onNavigate?.()
  }

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    if (!term) return
    router.push(markedHref ?? allGamesHref)
    finish()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      setIsOpen(false)
      props.onEscape?.()
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && hrefs.length > 0) {
      event.preventDefault()
      setIsOpen(true)
      if (!hasList) return
      const step = event.key === 'ArrowDown' ? 1 : -1
      setMarked((marked + step + hrefs.length) % hrefs.length)
    }
  }

  function handleBlur(event: FocusEvent<HTMLElement>) {
    if (!formRef.current?.contains(event.relatedTarget)) setIsOpen(false)
  }

  function getStatus() {
    if (hrefs.length > 0) return null
    if (search.isError) return "Search isn't working right now. Please try again."
    return isSearching ? 'Searching...' : `No games, devices or emulators found for “${term}”.`
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className={cn('relative', props.className)}>
      <SuggestionInput
        ref={inputRef}
        listId={listId}
        isExpanded={hasList}
        markedId={markedHref && getSuggestionId(listId, markedHref)}
        aria-label={SITE_SEARCH_LABEL}
        placeholder={SITE_SEARCH_PLACEHOLDER}
        enterKeyHint="search"
        maxLength={GAME_SEARCH_MAX_LENGTH}
        value={text}
        onFocus={() => setIsOpen(true)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onChange={(event) => {
          setText(event.target.value)
          setIsOpen(true)
          setMarked(0)
        }}
        leftIcon={
          isSearching ? <Loader2 className="size-5 animate-spin" /> : <Search className="size-5" />
        }
        rightIcon={props.rightIcon}
        inputClassName={cn('text-ellipsis', props.inputClassName)}
      />

      {hasList && (
        <div
          className={cn(
            'mt-2 overflow-y-auto overscroll-contain rounded-list bg-card-face p-2 shadow-modal',
            props.results === 'floating' &&
              'absolute top-full right-0 z-50 max-h-[min(36rem,72vh)] w-full min-w-88 transition-[opacity,translate] duration-220 ease-out starting:-translate-y-2 starting:opacity-0',
          )}
        >
          <output className="block p-2 text-left text-sm text-soft empty:hidden">
            {getStatus()}
          </output>
          <SuggestionList
            id={listId}
            label="Search results"
            sections={sections}
            lastRow={
              hasMoreGames
                ? {
                    href: allGamesHref,
                    content: (
                      <>
                        <span className="truncate">{`All ${gameCount.toLocaleString('en')} games that match “${term}”`}</span>
                        <ArrowRight aria-hidden className="size-4 shrink-0" />
                      </>
                    ),
                  }
                : null
            }
            markedHref={markedHref}
            isOutdated={search.isOutdated}
            onMark={(href) => setMarked(hrefs.indexOf(href))}
            onOpen={finish}
          />
        </div>
      )}
    </form>
  )
}
