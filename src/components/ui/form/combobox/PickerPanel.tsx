'use client'

import { Loader2, Search, X } from 'lucide-react'
import {
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useId,
  useRef,
  useState,
} from 'react'
import { LoadMoreMarker } from './LoadMoreMarker'
import { mergeOptions } from './option-helpers'
import { PickerOption } from './PickerOption'
import { PickerStatus } from './PickerStatus'
import {
  type OptionResults,
  type OptionSource,
  type RemoteOptions,
  type SelectOption,
} from './types'
import { useRemoteOptions } from './useRemoteOptions'
import { useStaticOptions } from './useStaticOptions'

export interface PickerPanelProps<TOption extends SelectOption> {
  source: OptionSource<TOption>
  label: string
  searchPlaceholder: string
  initialSearch: string
  /** Shown first, so the current choice is visible without scrolling. */
  selectedIds: ReadonlySet<string>
  /** The options that can be shown without being on a loaded page. */
  knownOptions: ReadonlyMap<string, SelectOption>
  multiple?: boolean
  onPick: (option: SelectOption, source: TOption | null) => void
  /** Adds a last row that uses the typed text itself. */
  onUseText?: (text: string) => void
  emptyMessage?: ReactElement
  footer?: ReactNode
}

export function PickerPanel<TOption extends SelectOption>(props: PickerPanelProps<TOption>) {
  const [search, setSearch] = useState(props.initialSearch)

  if (Array.isArray(props.source)) {
    return (
      <StaticPanel {...props} options={props.source} search={search} onSearchChange={setSearch} />
    )
  }
  return <RemotePanel {...props} remote={props.source} search={search} onSearchChange={setSearch} />
}

interface SearchState {
  search: string
  onSearchChange: (search: string) => void
}

function StaticPanel<TOption extends SelectOption>(
  props: PickerPanelProps<TOption> & SearchState & { options: TOption[] },
) {
  return <PickerContent {...props} results={useStaticOptions(props.options, props.search)} />
}

function RemotePanel<TOption extends SelectOption>(
  props: PickerPanelProps<TOption> & SearchState & { remote: RemoteOptions<TOption> },
) {
  return <PickerContent {...props} results={useRemoteOptions(props.remote, props.search)} />
}

type Row<TOption> =
  | { kind: 'option'; key: string; option: SelectOption; source: TOption | null }
  | { kind: 'text'; key: string; text: string }

function PickerContent<TOption extends SelectOption>(
  props: PickerPanelProps<TOption> & SearchState & { results: OptionResults<TOption> },
) {
  const results = props.results
  const listId = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  // Taken once on opening, so rows don't move while several are being selected.
  const [selectedOnOpen] = useState(props.selectedIds)
  const [active, setActive] = useState<{ search: string; key: string } | null>(null)

  const text = props.search.trim()
  const firstOptions = text
    ? []
    : [...selectedOnOpen].flatMap((id) => props.knownOptions.get(id) ?? [])
  const rows = buildRows(results.options, firstOptions)
  if (props.onUseText && text && !rows.some((row) => isNamed(row, text))) {
    rows.push({ kind: 'text', key: 'use-text', text })
  }

  // Found by key, because rows move when the name of a selected option loads late.
  const chosenIndex =
    active?.search === props.search ? rows.findIndex((row) => row.key === active.key) : -1
  const defaultIndex = text && isCurrent(rows[0]) ? 0 : -1
  const activeIndex = chosenIndex >= 0 ? chosenIndex : defaultIndex
  const getRowId = (index: number) => `${listId}-${index}`
  const activeRowId = activeIndex >= 0 ? getRowId(activeIndex) : undefined

  function isCurrent(row: Row<TOption> | undefined) {
    return row?.kind === 'option' ? results.isCurrent(row.option) : row !== undefined
  }

  function activate(index: number) {
    const target = rows[index]
    if (!target) return
    setActive({ search: props.search, key: target.key })
    const row = listRef.current?.querySelector(`[id="${getRowId(index)}"]`)
    row?.scrollIntoView({ block: 'nearest' })
  }

  function pick(row: Row<TOption>) {
    if (row.kind === 'text') props.onUseText?.(row.text)
    else props.onPick(row.option, row.source)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing || rows.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      const isLast = activeIndex === rows.length - 1
      if (results.hasMore && activeIndex >= rows.length - 2) results.loadMore()
      if (!isLast) activate(activeIndex + 1)
      else if (!results.hasMore) activate(0)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      activate(activeIndex > 0 ? activeIndex - 1 : rows.length - 1)
    } else if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault()
      const row = rows[activeIndex]
      if (row && isCurrent(row)) pick(row)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" onKeyDown={handleKeyDown}>
      <div className="relative shrink-0 border-b border-gray-200 dark:border-gray-700">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
          {results.isLoading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Search className="size-4" />
          )}
        </span>
        <input
          ref={searchRef}
          type="text"
          inputMode="search"
          enterKeyHint="done"
          role="combobox"
          aria-label={props.searchPlaceholder}
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={activeRowId}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder={props.searchPlaceholder}
          value={props.search}
          onChange={(event) => {
            props.onSearchChange(event.target.value)
            if (listRef.current) listRef.current.scrollTop = 0
          }}
          className="h-11 w-full bg-transparent pr-11 pl-10 text-base outline-none placeholder:text-gray-500 dark:placeholder:text-gray-400"
        />
        {props.search && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              props.onSearchChange('')
              searchRef.current?.focus()
            }}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-gray-500 hover:text-gray-700 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none focus-visible:ring-inset dark:text-gray-400 dark:hover:text-gray-200"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <div
        ref={listRef}
        className="scrollbar-native-thin min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div
          id={listId}
          role="listbox"
          aria-label={props.label}
          aria-multiselectable={props.multiple || undefined}
          aria-busy={results.isLoading}
          className={rows.length > 0 ? 'p-1' : undefined}
        >
          {rows.map((row, index) => (
            <PickerOption
              key={row.key}
              id={getRowId(index)}
              name={row.kind === 'text' ? `Use "${row.text}"` : row.option.name}
              description={row.kind === 'text' ? undefined : row.option.description}
              position={index + 1}
              total={results.hasMore ? -1 : rows.length}
              isActive={index === activeIndex}
              isSelected={row.kind === 'option' && props.selectedIds.has(row.option.id)}
              multiple={props.multiple}
              onHover={() => setActive({ search: props.search, key: row.key })}
              onPick={() => pick(row)}
            />
          ))}
        </div>
        <PickerStatus
          results={results}
          isEmpty={rows.length === 0}
          emptyMessage={props.emptyMessage}
        />
        <LoadMoreMarker results={results} listRef={listRef} count={rows.length} />
      </div>

      {props.footer}
    </div>
  )
}

function buildRows<TOption extends SelectOption>(
  options: TOption[],
  first: SelectOption[],
): Row<TOption>[] {
  const loaded = new Map(options.map((option) => [option.id, option]))
  return mergeOptions<SelectOption>(first, options).map((option) => ({
    kind: 'option',
    key: option.id,
    option,
    source: loaded.get(option.id) ?? null,
  }))
}

function isNamed<TOption>(row: Row<TOption>, text: string) {
  return row.kind === 'option' && row.option.name.toLowerCase() === text.toLowerCase()
}
