import { useState } from 'react'
import { FormDialog } from '@/components/admin'
import { SwitchField } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { type AdminRelease } from './ReleaseRow'

interface Props {
  release: AdminRelease
  onClose: () => void
}

export function DeleteReleaseDialog(props: Props) {
  const { release } = props
  const utils = api.useUtils()
  const [deleteFile, setDeleteFile] = useState(false)
  const deleteRelease = api.adminReleases.delete.useMutation({
    onSuccess: async (result) => {
      toast.success(`${release.versionName} deleted`)
      if (deleteFile && !result.fileDeleted) {
        toast.error('The APK file could not be deleted from the storage.')
      }
      if (result.latestRepublished === false) {
        toast.warning('latest.json could not be changed and may still offer the deleted release.')
      }
      await utils.adminReleases.list.invalidate()
      props.onClose()
    },
  })

  return (
    <FormDialog
      title={`Delete release ${release.versionName}?`}
      size="md"
      submitLabel="Delete release"
      submitVariant="destructive"
      cancelLabel="Keep release"
      isSaving={deleteRelease.isPending}
      error={
        deleteRelease.error
          ? getErrorMessage(deleteRelease.error, 'Failed to delete the release.')
          : undefined
      }
      onClose={props.onClose}
      onSubmit={() => deleteRelease.mutate({ id: release.id, deleteFile })}
    >
      <p>The release and the log of its downloads are deleted.</p>
      <SwitchField
        label="Delete the APK file too"
        hint="The download link stops working. This cannot be undone."
        checked={deleteFile}
        onChange={setDeleteFile}
      />
    </FormDialog>
  )
}
