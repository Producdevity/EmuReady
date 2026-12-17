'use client'

import { Upload } from 'lucide-react'
import { useMemo, useState, useCallback, useId, type DragEvent, type ChangeEvent } from 'react'
import { digestSha256 } from '@/app/admin/releases/utils/digestSha256'
import { Card, Button, Input, Select, type SelectChoice, TextArea, Toggle } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { bytesToHuman } from '@/utils/text'

type Channel = 'stable' | 'beta'

const CHANNEL_OPTIONS: SelectChoice<Channel>[] = [
  { value: 'stable', label: 'Stable' },
  { value: 'beta', label: 'Beta' },
]

export default function CreateReleaseCard() {
  const utils = api.useUtils()
  const idPrefix = useId()
  const [channel, setChannel] = useState<Channel>('stable')
  const [versionCode, setVersionCode] = useState('')
  const [versionName, setVersionName] = useState('')
  const [fileKey, setFileKey] = useState('')
  const [fileSha256, setFileSha256] = useState('')
  const [sizeBytes, setSizeBytes] = useState('')
  const [notes, setNotes] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [autoPublish, setAutoPublish] = useState(true)
  const [isDragging, setIsDragging] = useState(false)

  const createMutation = api.adminReleases.create.useMutation({
    onSuccess: async () => {
      toast.success('Release created')
      await utils.adminReleases.list.invalidate({})
    },
  })
  const publishLatest = api.adminReleases.publishLatest.useMutation({
    onSuccess: () => toast.success('latest.json updated'),
  })
  const getUploadUrl = api.adminReleases.getUploadUrl.useMutation()

  const canCreate = useMemo(() => {
    return (
      !!versionName &&
      !!versionCode &&
      !!fileKey &&
      !!fileSha256 &&
      !!sizeBytes &&
      !createMutation.isPending &&
      !isUploading
    )
  }, [
    versionName,
    versionCode,
    fileKey,
    fileSha256,
    sizeBytes,
    createMutation.isPending,
    isUploading,
  ])

  const handleUpload = async () => {
    if (!file) return
    try {
      setIsUploading(true)
      const size = file.size
      const sha256 = await digestSha256(file)
      const res = await getUploadUrl.mutateAsync({ channel, versionName, fileName: file.name })
      const upload = await fetch(res.url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/vnd.android.package-archive' },
        body: file,
      })
      if (!upload.ok) throw new Error(`R2 upload failed with status ${upload.status}`)
      setFileKey(res.key)
      setFileSha256(sha256)
      setSizeBytes(String(size))
      toast.success('APK uploaded to R2')
    } catch {
      toast.error('Upload failed. Check R2 permissions/CORS and try again.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleCreate = async () => {
    try {
      const vc = Number(versionCode)
      const sb = Number(sizeBytes)
      await createMutation.mutateAsync({
        channel,
        versionCode: vc,
        versionName,
        fileKey,
        fileSha256,
        sizeBytes: sb,
        notes: notes || undefined,
      })

      if (autoPublish) {
        await publishLatest.mutateAsync({
          channel,
          versionCode: vc,
          versionName,
          fileKey,
          fileSha256,
          sizeBytes: sb,
        })
      }

      setVersionCode('')
      setVersionName('')
      setFileKey('')
      setFileSha256('')
      setSizeBytes('')
      setNotes('')
      setFile(null)
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  const handleDragOver = useCallback((ev: DragEvent<HTMLDivElement>) => {
    ev.preventDefault()
    ev.stopPropagation()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((ev: DragEvent<HTMLDivElement>) => {
    ev.preventDefault()
    ev.stopPropagation()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((ev: DragEvent<HTMLDivElement>) => {
    ev.preventDefault()
    ev.stopPropagation()
    setIsDragging(false)

    const [droppedFile] = ev.dataTransfer.files
    if (!droppedFile || droppedFile.name.endsWith('.apk')) {
      return toast.error('Please drop a valid .apk file')
    }
    setFile(droppedFile)
  }, [])

  const handleFileSelect = useCallback((ev: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = ev.target.files?.[0]
    if (selectedFile) setFile(selectedFile)
  }, [])

  return (
    <Card className="p-6">
      <h3 className="text-lg font-semibold">Create Release</h3>
      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
        Upload an APK to Cloudflare R2, then create a release entry. Optionally publish
        <span className="font-mono"> latest.json </span>
        so the Profile downloads tab updates immediately.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="grid gap-2">
            <Select
              label="Release Channel"
              options={CHANNEL_OPTIONS}
              value={channel}
              onChange={setChannel}
            />
          </div>
          <div className="grid gap-2">
            <label
              htmlFor={`${idPrefix}-version-code`}
              className="text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Version Code
            </label>
            <Input
              id={`${idPrefix}-version-code`}
              inputMode="numeric"
              pattern="[0-9]*"
              value={versionCode}
              onChange={(e) => setVersionCode(e.target.value)}
              placeholder="e.g. 1031"
            />
          </div>
          <div className="grid gap-2">
            <label
              htmlFor={`${idPrefix}-version-name`}
              className="text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Version Name
            </label>
            <Input
              id={`${idPrefix}-version-name`}
              value={versionName}
              onChange={(e) => setVersionName(e.target.value)}
              placeholder="e.g. 0.10.31"
            />
          </div>
        </div>

        <div className="grid gap-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">APK File</span>
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`
              relative rounded-xl border-2 border-dashed transition-all
              ${
                isDragging
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50'
              }
              ${file ? 'p-4' : 'p-8'}
            `}
          >
            {file ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    <Upload className="w-5 h-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                      {file.name}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {bytesToHuman(file.size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => setFile(null)}>
                    Remove
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleUpload}
                    isLoading={isUploading || getUploadUrl.isPending}
                    disabled={!versionName}
                  >
                    Upload to R2
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center">
                <div className="mx-auto w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center mb-3">
                  <Upload className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                </div>
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-1">
                  Drop APK file here or click to browse
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                  We&apos;ll compute SHA‑256 and size on upload
                </p>
                <input
                  type="file"
                  id="apk-file-input"
                  accept=".apk"
                  className="hidden"
                  onChange={handleFileSelect}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => document.getElementById('apk-file-input')?.click()}
                >
                  Choose File
                </Button>
              </div>
            )}
          </div>
          {(!versionName || versionName.trim() === '') && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Set a Version Name before uploading
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="grid gap-2">
            <label
              htmlFor={`${idPrefix}-file-key`}
              className="text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              R2 Key
            </label>
            <Input
              id={`${idPrefix}-file-key`}
              value={fileKey}
              onChange={(ev) => setFileKey(ev.target.value)}
              placeholder="android/stable/emuready_0.10.31.apk"
              readOnly={!fileKey}
            />
          </div>
          <div className="grid gap-2">
            <label
              htmlFor={`${idPrefix}-sha256`}
              className="text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              SHA‑256
            </label>
            <Input
              id={`${idPrefix}-sha256`}
              value={fileSha256}
              onChange={(ev) => setFileSha256(ev.target.value)}
              placeholder="Computed after upload"
              readOnly={!fileSha256}
            />
          </div>
          <div className="grid gap-2">
            <label
              htmlFor={`${idPrefix}-size`}
              className="text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Size
            </label>
            <Input
              id={`${idPrefix}-size`}
              inputMode="numeric"
              pattern="[0-9]*"
              value={sizeBytes}
              onChange={(ev) => setSizeBytes(ev.target.value)}
              placeholder="Bytes"
              readOnly={!sizeBytes}
            />
          </div>
        </div>

        <div className="grid gap-2">
          <label
            htmlFor={`${idPrefix}-notes`}
            className="text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Notes (optional)
          </label>
          <TextArea
            id={`${idPrefix}-notes`}
            rows={3}
            value={notes}
            onChange={(ev) => setNotes(ev.target.value)}
            placeholder="Internal notes for this release"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <Toggle
            checked={autoPublish}
            onChange={setAutoPublish}
            size="sm"
            label="Auto-publish latest.json"
          />
          <Button
            variant="outline"
            onClick={() => {
              setVersionCode('')
              setVersionName('')
              setFileKey('')
              setFileSha256('')
              setSizeBytes('')
              setNotes('')
              setFile(null)
            }}
          >
            Reset
          </Button>
          <Button
            onClick={handleCreate}
            disabled={!canCreate || createMutation.isPending}
            isLoading={createMutation.isPending}
          >
            Create release
          </Button>
        </div>
      </div>
    </Card>
  )
}
