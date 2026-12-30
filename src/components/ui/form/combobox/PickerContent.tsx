'use client'

import { Loader2, Search, X } from 'lucide-react'
import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { LoadMoreMarker } from './LoadMoreMarker'
import { mergeOptions } from './option-helpers'
import { PickerOption } from './PickerOption'
import { type PickerPanelProps } from './PickerPanel'
import { PickerSkeleton } from './PickerSkeleton'
import { PickerStatus } from './PickerStatus'
import { type SelectOption, type OptionResults } from './types'

export interface SearchState {
  search: string
  onSearchChange: (search: string) => void
}

type Row<TOption> =
  | { kind: 'option'; key: string; option: SelectOption; source: TOption | null }
  | { kind: 'text'; key: string; text: string }

export function PickerContent<TOption extends SelectOption>(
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
  const isTextTooEarly = results.isLoading && rows[0]?.kind === 'text'
  const defaultIndex = text && rows.length > 0 && !isTextTooEarly ? 0 : -1
  const activeIndex = chosenIndex >= 0 ? chosenIndex : defaultIndex
  const getRowId = (index: number) => `${listId}-${index}`
  const activeRowId = activeIndex >= 0 ? getRowId(activeIndex) : undefined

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

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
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
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const row = rows[activeIndex]
      if (row) pick(row)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative mx-2 my-2 shrink-0 max-sm:mx-4 max-sm:mt-0">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-soft">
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
          onKeyDown={handleKeyDown}
          onChange={(event) => {
            props.onSearchChange(event.target.value)
            if (listRef.current) listRef.current.scrollTop = 0
          }}
          className="h-12 w-full rounded-input bg-well pr-12 pl-11.5 font-medium shadow-sunken outline-none contrast-line placeholder:text-soft"
        />
        {props.search && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              props.onSearchChange('')
              searchRef.current?.focus()
            }}
            className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center text-soft hover:text-ink focus-visible:-outline-offset-3"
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
          className={rows.length > 0 ? 'p-1.5' : undefined}
        >
          {rows.map((row, index) => (
            <PickerOption
              key={row.key}
              id={getRowId(index)}
              name={row.kind === 'text' ? `Use "${row.text}"` : row.option.name}
              description={row.kind === 'text' ? undefined : row.option.description}
              picture={row.kind === 'text' ? undefined : row.option.picture}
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
        {results.isLoading && rows.length === 0 && <PickerSkeleton />}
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
