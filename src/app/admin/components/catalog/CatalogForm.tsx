import { Copy } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { isDeepEqual } from 'remeda'
import { Button, Card, LockableFieldset } from '@/components/ui'
import { useReportChanges } from '@/hooks/admin'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { copyToClipboard } from '@/utils/copyToClipboard'
import getErrorMessage from '@/utils/getErrorMessage'
import { type CatalogFormControl } from './catalog.types'

interface Props {
  /** The kind of entry in the middle of a sentence, for example "device". */
  noun: string
  control: CatalogFormControl<{ id: string }>
  /** The fields as they are now. */
  draft: object
  /** Whether the fields can be saved. It shows what is missing. */
  check: () => boolean
  /** Resolves to the id of the entry. */
  save: () => Promise<string>
  note?: ReactNode
  /** More about the entry, below the form. */
  aside?: ReactNode
  children: ReactNode
}

/** Give it the id of the entry as `key`, so the fields of one entry never show for another. */
export function CatalogForm(props: Props) {
  const { noun, control } = props
  const { entry } = control
  const [saved, setSaved] = useState(props.draft)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string>()
  const title = entry ? `Edit ${noun}` : `Add ${noun}`
  const name = `${noun.charAt(0).toUpperCase()}${noun.slice(1)}`

  useReportChanges(!isDeepEqual(saved, props.draft), control.setHasChanges)

  async function save() {
    setError(undefined)
    if (!props.check()) return
    setIsSaving(true)
    try {
      const id = await props.save()
      setSaved(props.draft)
      toast.success(entry ? `${name} saved` : `${name} added`)
      await control.onSaved(id)
    } catch (caught) {
      logger.error(`Failed to save the ${noun}:`, caught)
      setError(getErrorMessage(caught, `Failed to save the ${noun}.`))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card>
      <form
        noValidate
        aria-label={title}
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <h2 className="text-section">{title}</h2>
        <LockableFieldset isLocked={isSaving} className="mt-4 min-w-0 space-y-5">
          {props.children}
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" isLoading={isSaving}>
              {entry ? 'Save changes' : title}
            </Button>
            {entry ? (
              <>
                <Button variant="danger" disabled={control.isInUse} onClick={control.onDelete}>
                  Delete
                </Button>
                <Button
                  variant="ghost"
                  icon={Copy}
                  className="ml-auto"
                  onClick={() => copyToClipboard(entry.id, 'ID')}
                >
                  Copy ID
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={control.onCancel}>
                Cancel
              </Button>
            )}
          </div>
        </LockableFieldset>
      </form>
      {entry && props.note && <p className="mt-3.5 text-sm text-soft">{props.note}</p>}
      {entry && props.aside}
    </Card>
  )
}
