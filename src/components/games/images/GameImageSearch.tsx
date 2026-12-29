'use client'

import { Search } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, Input, SegmentedControl, Toggle } from '@/components/ui'
import useDebouncedValue from '@/hooks/useDebouncedValue'
import { IgdbImages } from './IgdbImages'
import { RawgImages } from './RawgImages'
import { TgdbImages } from './TgdbImages'

const MIN_SEARCH_LENGTH = 2

const SERVICES = [
  { value: 'tgdb', label: 'TheGamesDB' },
  { value: 'rawg', label: 'RAWG' },
  { value: 'igdb', label: 'IGDB' },
] as const

type Service = (typeof SERVICES)[number]['value']

interface Props {
  gameTitle: string
  system: { name: string; key: string | null } | undefined
  /** The server only gives the images of IGDB to moderators. */
  canSearchIgdb: boolean
  selectedUrl: string
  onPick: (url: string) => void
}

export function GameImageSearch(props: Props) {
  const [service, setService] = useState<Service>('tgdb')
  const [term, setTerm] = useState(props.gameTitle)
  const [isAllTypes, setIsAllTypes] = useState(false)
  const search = useDebouncedValue(term.trim(), 300)
  const results = { search, selectedUrl: props.selectedUrl, onPick: props.onPick }

  return (
    <div className="min-w-0 space-y-4">
      <SegmentedControl
        label="Image service"
        options={SERVICES.filter((option) => option.value !== 'igdb' || props.canSearchIgdb)}
        value={service}
        onChange={setService}
        className="grid w-full"
      />
      <Input
        type="search"
        aria-label="Game title"
        placeholder="Game title"
        leftIcon={<Search className="size-4.5" />}
        value={term}
        onChange={(event) => setTerm(event.target.value)}
      />
      {service !== 'igdb' && (
        <Toggle
          size="sm"
          label={service === 'rawg' ? 'Include screenshots' : 'Include all image types'}
          checked={isAllTypes}
          onChange={setIsAllTypes}
        />
      )}
      {search.length < MIN_SEARCH_LENGTH ? (
        <EmptyState title="Enter a game title" />
      ) : service === 'rawg' ? (
        <RawgImages {...results} systemName={props.system?.name} isAllTypes={isAllTypes} />
      ) : service === 'tgdb' ? (
        <TgdbImages {...results} systemKey={props.system?.key} isAllTypes={isAllTypes} />
      ) : (
        <IgdbImages key={search} {...results} />
      )}
    </div>
  )
}
