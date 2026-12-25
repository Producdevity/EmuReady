import { useRef, useState } from 'react'
import { api } from '@/lib/api'
import { type ReleaseDraft } from './release-draft'
import { digestSha256 } from './utils/digestSha256'
import { uploadApk } from './utils/uploadApk'

interface UploadedFile {
  file: File
  /** The place in the storage follows from the channel, the version and the build. */
  target: string
  fileKey: string
  fileSha256: string
}

export function useAddRelease() {
  const utils = api.useUtils()
  const getUploadUrl = api.adminReleases.getUploadUrl.useMutation()
  const createRelease = api.adminReleases.create.useMutation()
  const publishLatest = api.adminReleases.publishLatest.useMutation()
  const [progress, setProgress] = useState<number | null>(null)
  const uploadRef = useRef<AbortController>(null)
  const uploadedRef = useRef<UploadedFile>(null)

  async function upload(draft: ReleaseDraft, file: File): Promise<UploadedFile> {
    const versionName = draft.versionName.trim()
    const versionCode = Number(draft.versionCode)
    const target = `${draft.channel}/${versionName}/${versionCode}`
    const earlier = uploadedRef.current
    if (earlier?.file === file && earlier.target === target) return earlier

    const controller = new AbortController()
    uploadRef.current = controller
    setProgress(0)
    try {
      const [fileSha256, { url, key }] = await Promise.all([
        digestSha256(file),
        getUploadUrl.mutateAsync({ channel: draft.channel, versionName, versionCode }),
      ])
      controller.signal.throwIfAborted()
      await uploadApk(url, file, { signal: controller.signal, onProgress: setProgress })
      uploadedRef.current = { file, target, fileKey: key, fileSha256 }
      return uploadedRef.current
    } finally {
      setProgress(null)
      uploadRef.current = null
    }
  }

  /** Resolves to whether the release is also offered as the update. */
  async function add(draft: ReleaseDraft, file: File): Promise<boolean> {
    const { fileKey, fileSha256 } = await upload(draft, file)
    const release = await createRelease.mutateAsync({
      channel: draft.channel,
      versionName: draft.versionName.trim(),
      versionCode: Number(draft.versionCode),
      fileKey,
      fileSha256,
      sizeBytes: file.size,
      notes: draft.notes.trim() || undefined,
    })
    uploadedRef.current = null
    await utils.adminReleases.list.invalidate()
    if (!draft.isOffered) return false
    // The release exists by now, so a failure here must not look like the release failed.
    return publishLatest.mutateAsync({ id: release.id }).then(
      () => true,
      () => false,
    )
  }

  return { add, progress, cancelUpload: () => uploadRef.current?.abort() }
}
