import { useEffect, useState } from 'react'
import { AdminNotice } from '@/components/admin'
import { Button, CodeArea, useConfirmDialog } from '@/components/ui'
import { getConfigChanges } from '@/features/emulators/custom-field-config/shared/config-changes'
import {
  type CustomFieldConfig,
  type CustomFieldConfigSnapshot,
  parseConfigJson,
} from '@/features/emulators/custom-field-config/shared/config.schemas'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { copyToClipboard } from '@/utils/copyToClipboard'
import getErrorMessage from '@/utils/getErrorMessage'

const SHOWN_NAMES = 5

const toJson = (configuration: CustomFieldConfig) => JSON.stringify(configuration, null, 2)

function describeNames(names: readonly string[]) {
  if (names.length === 0) return 'Nothing'
  const shown = names.slice(0, SHOWN_NAMES).join(', ')
  return names.length > SHOWN_NAMES ? `${shown} and ${names.length - SHOWN_NAMES} more` : shown
}

interface Props {
  emulator: { id: string; name: string }
  snapshot: CustomFieldConfigSnapshot
  /** Whether there are changes that would be lost. */
  onDraftChange: (hasDraft: boolean) => void
  onSaved: () => void
}

export function ConfigJsonEditor(props: Props) {
  const { emulator, onDraftChange } = props
  const [saved, setSaved] = useState(props.snapshot)
  const [json, setJson] = useState(() => toJson(props.snapshot.configuration))
  const [error, setError] = useState('')
  const confirm = useConfirmDialog()
  const saveConfig = api.customFieldConfigs.save.useMutation()
  const parsed = parseConfigJson(json)
  const savedJson = toJson(saved.configuration)
  const hasChanges = parsed.success ? toJson(parsed.data) !== savedJson : json !== savedJson

  useEffect(() => {
    onDraftChange(hasChanges)
    if (!hasChanges) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [hasChanges, onDraftChange])

  function change(next: string) {
    setJson(next)
    setError('')
  }

  async function save() {
    if (!parsed.success || !hasChanges) return
    const changes = getConfigChanges(saved.configuration, parsed.data)
    const confirmed = await confirm({
      title: `Save JSON for ${emulator.name}?`,
      details: [
        { label: `Added, ${changes.added.length}`, value: describeNames(changes.added) },
        { label: `Changed, ${changes.changed.length}`, value: describeNames(changes.changed) },
        {
          label: `Deleted, ${changes.deleted.length}`,
          value: describeNames(changes.deleted),
          tone: changes.deleted.length > 0 ? 'danger' : 'default',
        },
      ],
      confirmText: 'Save JSON',
      cancelText: 'Keep editing',
    })
    if (!confirmed) return
    setError('')
    try {
      const next = await saveConfig.mutateAsync({
        emulatorId: emulator.id,
        configuration: parsed.data,
        expectedRevision: saved.revision,
      })
      setSaved(next)
      setJson(toJson(next.configuration))
      toast.success('Settings saved')
      props.onSaved()
    } catch (caught) {
      setError(getErrorMessage(caught, 'Failed to save the JSON.'))
    }
  }

  return (
    <div className="space-y-4.5">
      <CodeArea
        aria-label="Settings as JSON"
        aria-invalid={parsed.success ? undefined : true}
        aria-describedby={parsed.success ? undefined : 'config-json-error'}
        value={json}
        disabled={saveConfig.isPending}
        onChange={(event) => change(event.target.value)}
      />
      {!parsed.success && (
        <p id="config-json-error" role="alert" className="whitespace-pre-wrap text-danger">
          {parsed.error}
        </p>
      )}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <AdminNotice tone="warning" title="Settings that are missing here are deleted">
        A setting used in reports cannot be deleted. Keep the id of a setting when you rename it.
      </AdminNotice>
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={!parsed.success || !hasChanges}
          isLoading={saveConfig.isPending}
          onClick={() => void save()}
        >
          Save JSON
        </Button>
        <Button
          variant="secondary"
          disabled={!parsed.success}
          onClick={() => {
            if (parsed.success) change(toJson(parsed.data))
          }}
        >
          Format
        </Button>
        <Button variant="secondary" onClick={() => copyToClipboard(json, 'JSON')}>
          Copy
        </Button>
        <Button variant="secondary" disabled={json === savedJson} onClick={() => change(savedJson)}>
          Undo changes
        </Button>
      </div>
    </div>
  )
}
