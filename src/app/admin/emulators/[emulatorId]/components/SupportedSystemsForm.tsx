import { useState } from 'react'
import { AdminErrorState, AdminToolbar } from '@/components/admin'
import { Button, Checkbox, ListSkeleton } from '@/components/ui'
import { api } from '@/lib/api'
import getErrorMessage from '@/utils/getErrorMessage'
import { runWithToast } from '@/utils/runWithToast'

interface Props {
  emulator: { id: string; systems: { id: string }[] }
  canChange: boolean
}

/** Give it the saved systems as `key`, so a new choice of the server replaces the draft. */
export function SupportedSystemsForm(props: Props) {
  const [savedIds] = useState(() => new Set(props.emulator.systems.map((system) => system.id)))
  const [chosenIds, setChosenIds] = useState<ReadonlySet<string>>(savedIds)
  const [search, setSearch] = useState('')
  const utils = api.useUtils()
  const systems = api.systems.get.useQuery({})
  const saveSystems = api.emulators.updateSupportedSystems.useMutation()

  if (!systems.data) {
    return systems.error ? (
      <AdminErrorState
        message={getErrorMessage(systems.error)}
        onRetry={() => void systems.refetch()}
      />
    ) : (
      <ListSkeleton rows={6} />
    )
  }

  // The saved ones stay on top while the person chooses, so no row jumps away.
  const shown = systems.data
    .filter((system) => system.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort(
      (a, b) =>
        Number(savedIds.has(b.id)) - Number(savedIds.has(a.id)) || a.name.localeCompare(b.name),
    )

  function choose(id: string, isChosen: boolean) {
    setChosenIds((current) => {
      const next = new Set(current)
      if (isChosen) next.add(id)
      else next.delete(id)
      return next
    })
  }

  async function save() {
    await runWithToast(async () => {
      await saveSystems.mutateAsync({
        emulatorId: props.emulator.id,
        systemIds: [...chosenIds],
      })
      return 'Systems saved'
    }, 'Failed to save the systems')
    await utils.emulators.byId.invalidate({ id: props.emulator.id })
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <AdminToolbar search={{ value: search, onChange: setSearch, label: 'Search systems' }} />
      {shown.length > 0 ? (
        <ul className="relative -mx-1 max-h-112 divide-y overflow-y-auto px-1">
          {shown.map((system) => (
            <li key={system.id}>
              <Checkbox
                className="min-h-11.5 w-full font-medium"
                label={<span className="min-w-0 wrap-anywhere">{system.name}</span>}
                checked={chosenIds.has(system.id)}
                disabled={!props.canChange || saveSystems.isPending}
                onChange={(event) => choose(system.id, event.target.checked)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-soft">No system found.</p>
      )}
      {props.canChange ? (
        <Button type="submit" className="mt-5" isLoading={saveSystems.isPending}>
          Save systems
        </Button>
      ) : (
        <p className="mt-4 text-sm text-soft">Only a Super Admin can change systems.</p>
      )}
    </form>
  )
}
