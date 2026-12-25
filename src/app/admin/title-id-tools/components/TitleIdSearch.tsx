import { useState } from 'react'
import { AdminErrorState, TwoColumns } from '@/components/admin'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FormField,
  Input,
  List,
  ListRow,
  ListSkeleton,
  Select,
} from '@/components/ui'
import { api } from '@/lib/api'
import { type TitleIdPlatformId } from '@/schemas/titleId'
import { SourceInfo } from './SourceInfo'
import { ToolResults } from './ToolResults'

const MAX_RESULTS = 20

export function TitleIdSearch() {
  const providersQuery = api.titleIdTools.providers.useQuery()
  const utils = api.useUtils()
  const [chosenId, setChosenId] = useState<TitleIdPlatformId | null>(null)
  const [gameName, setGameName] = useState('')
  const [maxResults, setMaxResults] = useState('5')
  const [isChecked, setIsChecked] = useState(false)
  const search = api.titleIdTools.search.useMutation({
    onSuccess: () => utils.titleIdTools.stats.invalidate(),
  })

  if (providersQuery.error && !providersQuery.data) {
    return (
      <AdminErrorState
        message={providersQuery.error.message}
        onRetry={() => void providersQuery.refetch()}
      />
    )
  }
  if (!providersQuery.data) return <ListSkeleton rows={4} />

  const { providers } = providersQuery.data
  const source = providers.find((provider) => provider.id === chosenId) ?? providers[0]
  if (!source) return <EmptyState title="No source of title IDs is set up" />

  const name = gameName.trim()
  const count = Number(maxResults)
  const isCountValid = Number.isInteger(count) && count >= 1 && count <= MAX_RESULTS

  function submit() {
    setIsChecked(true)
    if (!source || name.length < 2 || !isCountValid) return
    search.mutate({ platformId: source.id, gameName: name, maxResults: count })
  }

  const results = search.data?.results ?? []
  const bestId = search.data?.bestMatch?.titleId

  return (
    <TwoColumns>
      <Card>
        <form
          noValidate
          aria-label="Search one game"
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <div>
            <Select
              label="Source"
              options={providers.map((provider) => ({ value: provider.id, label: provider.label }))}
              value={source.id}
              onChange={setChosenId}
            />
            <SourceInfo source={source} />
          </div>
          <FormField
            label="Game"
            isRequired
            error={isChecked && name.length < 2 ? 'Enter at least 2 characters.' : undefined}
          >
            {(field) => (
              <Input
                {...field}
                value={gameName}
                onChange={(event) => setGameName(event.target.value)}
              />
            )}
          </FormField>
          <FormField
            label={`Highest number of results, 1 to ${MAX_RESULTS}`}
            error={
              isChecked && !isCountValid ? `Enter a number from 1 to ${MAX_RESULTS}.` : undefined
            }
          >
            {(field) => (
              <Input
                {...field}
                type="number"
                min={1}
                max={MAX_RESULTS}
                value={maxResults}
                onChange={(event) => setMaxResults(event.target.value)}
              />
            )}
          </FormField>
          <Button type="submit" isLoading={search.isPending}>
            Search
          </Button>
        </form>
      </Card>
      <ToolResults
        isLoading={search.isPending}
        error={search.error}
        onRetry={submit}
        answer={search.data}
        isEmpty={results.length === 0}
        intro="Search a game to see its title IDs and how well they match."
      >
        <List surface="flat">
          {results.map((result) => (
            <ListRow
              key={`${result.providerId}-${result.titleId}`}
              title={result.name}
              detail={[
                result.titleId,
                result.region,
                result.productCode,
                `compared as ${result.normalizedTitle}`,
              ]
                .filter(Boolean)
                .join(', ')}
              trailing={
                <span className="flex shrink-0 items-center gap-3">
                  {result.titleId === bestId && <Badge variant="success">Best match</Badge>}
                  <span className="font-semibold tabular-nums">{`${Math.round(result.score)}%`}</span>
                </span>
              }
            />
          ))}
        </List>
      </ToolResults>
    </TwoColumns>
  )
}
