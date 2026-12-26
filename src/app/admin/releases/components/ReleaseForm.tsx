import { useState } from 'react'
import {
  CHANNEL_OPTIONS,
  EMPTY_RELEASE,
  getReleaseErrors,
  type ReleaseDraft,
} from '@/app/admin/releases/release-draft'
import { useAddRelease } from '@/app/admin/releases/useAddRelease'
import {
  Button,
  Card,
  FormField,
  Input,
  LockableFieldset,
  SegmentedControl,
  SwitchField,
  TextArea,
} from '@/components/ui'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { ApkField } from './ApkField'

export function ReleaseForm() {
  const [draft, setDraft] = useState(EMPTY_RELEASE)
  const [isChecked, setIsChecked] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [failure, setFailure] = useState<string>()
  const { add, progress, cancelUpload } = useAddRelease()
  const errors = isChecked ? getReleaseErrors(draft) : {}
  const change = (changes: Partial<ReleaseDraft>) =>
    setDraft((current) => ({ ...current, ...changes }))

  function clear() {
    setDraft({ ...EMPTY_RELEASE, channel: draft.channel, isOffered: draft.isOffered })
    setIsChecked(false)
    setFailure(undefined)
  }

  async function submit() {
    setIsChecked(true)
    setFailure(undefined)
    if (!draft.file || Object.keys(getReleaseErrors(draft)).length > 0) return
    setIsSaving(true)
    try {
      const isOffered = await add(draft, draft.file)
      const name = draft.versionName.trim()
      if (draft.isOffered && !isOffered) {
        toast.warning(`${name} is added, but not offered as an update. Publish it from the list.`)
      } else {
        toast.success(isOffered ? `${name} added and offered as an update` : `${name} added`)
      }
      clear()
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      logger.error('Failed to add the release:', error)
      setFailure(getErrorMessage(error, 'Failed to add the release.'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card>
      <form
        noValidate
        aria-labelledby="new-release"
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <h2 id="new-release" className="text-section">
          New release
        </h2>
        <LockableFieldset isLocked={isSaving} className="min-w-0 space-y-5">
          <SegmentedControl
            label="Channel"
            options={CHANNEL_OPTIONS}
            value={draft.channel}
            onChange={(channel) => change({ channel })}
            className="w-full"
          />
          {draft.channel === 'stable' && (
            <p className="-mt-3 text-sm text-soft">
              People who follow new releases get a notification.
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Version" error={errors.versionName} isRequired>
              {(field) => (
                <Input
                  {...field}
                  value={draft.versionName}
                  onChange={(event) => change({ versionName: event.target.value })}
                  placeholder="1.15.0"
                  maxLength={50}
                />
              )}
            </FormField>
            <FormField label="Build number" error={errors.versionCode} isRequired>
              {(field) => (
                <Input
                  {...field}
                  inputMode="numeric"
                  value={draft.versionCode}
                  onChange={(event) => change({ versionCode: event.target.value.trim() })}
                  placeholder="11500"
                />
              )}
            </FormField>
          </div>
        </LockableFieldset>
        <ApkField
          file={draft.file}
          onChange={(file) => change({ file })}
          progress={progress}
          onCancel={cancelUpload}
          error={errors.file}
        />
        <LockableFieldset isLocked={isSaving} className="min-w-0 space-y-5">
          <FormField label="Internal notes" note="optional" hint="Shown only in the admin area.">
            {(field) => (
              <TextArea
                {...field}
                rows={4}
                value={draft.notes}
                onChange={(event) => change({ notes: event.target.value })}
                maxLength={5000}
              />
            )}
          </FormField>
          <SwitchField
            label="Offer as an update right away"
            hint="Changes latest.json"
            checked={draft.isOffered}
            onChange={(isOffered) => change({ isOffered })}
            disabled={isSaving}
          />
          {failure && (
            <p role="alert" className="text-danger">
              {failure}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" isLoading={isSaving}>
              Add release
            </Button>
            <Button variant="secondary" onClick={clear}>
              Clear form
            </Button>
          </div>
        </LockableFieldset>
      </form>
    </Card>
  )
}
