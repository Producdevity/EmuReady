import { useState } from 'react'
import {
  MAX_STEAM_IDS,
  readSteamIds,
  SAMPLE_STEAM_IDS,
  toSteamRow,
  toSteamText,
} from '@/app/admin/title-id-tools/steam-lookup'
import { AdminFacts, TwoColumns } from '@/components/admin'
import {
  Autocomplete,
  Button,
  Card,
  FormField,
  Input,
  List,
  ListRow,
  SwitchField,
  TextArea,
} from '@/components/ui'
import { type SelectOption } from '@/components/ui/form/combobox/types'
import { getRatingColors } from '@/data/ratings'
import { useEmulatorOptions } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { type RouterInput } from '@/types/trpc'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { formatCountLabel } from '@/utils/text'
import { ToolResults } from './ToolResults'

const MAX_REPORTS = 50

export function SteamLookup() {
  const emulatorOptions = useEmulatorOptions()
  const [text, setText] = useState('')
  const [emulator, setEmulator] = useState<SelectOption | null>(null)
  const [reportsPerGame, setReportsPerGame] = useState('1')
  const [showNsfw, setShowNsfw] = useState(false)
  const [minimal, setMinimal] = useState(true)
  const [isChecked, setIsChecked] = useState(false)
  const [asked, setAsked] = useState<RouterInput['titleIdTools']['batchSteamAppIds'] | null>(null)
  const query = api.titleIdTools.batchSteamAppIds.useQuery(asked ?? { steamAppIds: [] }, {
    enabled: asked !== null,
  })

  const { ids, ignoredCount } = readSteamIds(text)
  const count = Number(reportsPerGame)
  const isCountValid = Number.isInteger(count) && count >= 1 && count <= MAX_REPORTS
  const idsError =
    ids.length === 0
      ? 'Enter at least one Steam app ID.'
      : ids.length > MAX_STEAM_IDS
        ? `Enter ${MAX_STEAM_IDS.toLocaleString('en')} IDs at most.`
        : undefined
  const rows = (query.data?.results ?? []).map(toSteamRow)

  function submit() {
    setIsChecked(true)
    if (idsError || !isCountValid) return
    setAsked({
      steamAppIds: ids,
      emulatorName: emulator?.name,
      maxListingsPerGame: count,
      showNsfw,
      minimal,
    })
  }

  return (
    <TwoColumns>
      <Card>
        <form
          noValidate
          aria-label="Search a Steam list"
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <FormField
            label="Steam app IDs"
            isRequired
            error={isChecked ? idsError : undefined}
            hint={
              <>
                {`${ids.length.toLocaleString('en')} of ${MAX_STEAM_IDS.toLocaleString('en')}. `}
                {ignoredCount > 0 && (
                  <span>{`${formatCountLabel('entry', ignoredCount)} left out, not a number. `}</span>
                )}
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto p-0 align-baseline"
                  onClick={() => setText(SAMPLE_STEAM_IDS.join('\n'))}
                >
                  Use sample IDs
                </Button>
              </>
            }
          >
            {(field) => (
              <TextArea
                {...field}
                rows={6}
                inputMode="numeric"
                placeholder="One ID per line"
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            )}
          </FormField>
          <FormField label="Emulator" note="optional">
            {(field) => (
              <Autocomplete
                {...field}
                aria-label="Emulator"
                value={emulator?.id}
                selectedOption={emulator}
                options={emulatorOptions}
                onChange={(_id, option) => setEmulator(option)}
                placeholder="Any emulator"
                searchPlaceholder="Search emulators"
              />
            )}
          </FormField>
          <FormField
            label={`Reports per game, 1 to ${MAX_REPORTS}`}
            error={
              isChecked && !isCountValid ? `Enter a number from 1 to ${MAX_REPORTS}.` : undefined
            }
          >
            {(field) => (
              <Input
                {...field}
                type="number"
                min={1}
                max={MAX_REPORTS}
                value={reportsPerGame}
                onChange={(event) => setReportsPerGame(event.target.value)}
              />
            )}
          </FormField>
          <div className="divide-y divide-line">
            <SwitchField label="Include adult games" checked={showNsfw} onChange={setShowNsfw} />
            <SwitchField
              label="Short answer"
              hint="One report per game, without details"
              checked={minimal}
              onChange={setMinimal}
            />
          </div>
          <Button type="submit" isLoading={query.isFetching}>
            Search
          </Button>
        </form>
      </Card>
      <div className="min-w-0">
        {query.data && (
          <AdminFacts
            facts={[
              { value: query.data.totalFound, label: 'found' },
              { value: query.data.totalNotFound, label: 'not found' },
            ]}
          />
        )}
        <ToolResults
          isLoading={query.isFetching}
          error={query.error}
          onRetry={() => void query.refetch()}
          answer={query.data}
          isEmpty={rows.length === 0}
          intro="Search a list of Steam app IDs to see which games EmuReady knows."
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => copyToClipboard(toSteamText(rows), 'the results')}
            >
              Copy results
            </Button>
          }
        >
          <List surface="flat">
            {rows.map((row, index) => (
              <ListRow
                key={`${row.steamId}-${index}`}
                title={row.title ?? row.steamId}
                detail={
                  row.gameId ? [row.steamId, ...row.facts].join(', ') : 'No game with this ID'
                }
                href={row.gameId ? `/games/${row.gameId}` : undefined}
                trailing={
                  row.rating && (
                    <span className={cn('font-semibold', getRatingColors(row.rating.rank).text)}>
                      {row.rating.label}
                    </span>
                  )
                }
              />
            ))}
          </List>
        </ToolResults>
      </div>
    </TwoColumns>
  )
}
