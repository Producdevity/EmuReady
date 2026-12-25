import { type DragEvent, useRef, useState } from 'react'
import { Button } from '@/components/ui'
import { cn } from '@/lib/utils'
import { bytesToHuman } from '@/utils/text'

interface Props {
  file: File | null
  onChange: (file: File | null) => void
  /** The uploaded part, from 0 to 1, while the file is on its way. */
  progress: number | null
  onCancel: () => void
  error?: string
}

export function ApkField(props: Props) {
  const { file, progress } = props
  const inputRef = useRef<HTMLInputElement>(null)
  const [isOver, setIsOver] = useState(false)
  const [refusal, setRefusal] = useState<string>()
  const percent = Math.round((progress ?? 0) * 100)
  const error = refusal ?? props.error

  function choose(chosen: File | undefined) {
    if (!chosen) return
    const isApk = chosen.name.toLowerCase().endsWith('.apk')
    setRefusal(isApk ? undefined : `${chosen.name} is not an APK file.`)
    if (isApk) props.onChange(chosen)
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsOver(false)
    if (progress === null) choose(event.dataTransfer.files[0])
  }

  return (
    <div>
      <div
        data-testid="apk-drop"
        onDragOver={(event) => {
          event.preventDefault()
          setIsOver(true)
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={drop}
        className={cn(
          'flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-well px-5 py-4 shadow-sunken',
          isOver && 'ring-2 ring-accent',
          error && 'ring-2 ring-danger',
        )}
      >
        <div className="min-w-0 flex-[1_1_10rem]">
          <p className="font-semibold wrap-anywhere">{file?.name ?? 'APK file'}</p>
          <p className="text-sm text-soft tabular-nums">
            {progress !== null
              ? `${percent}% uploaded`
              : file
                ? bytesToHuman(file.size)
                : 'Drop the file here'}
          </p>
          {progress !== null && (
            <progress
              aria-label="Upload"
              max={100}
              value={percent}
              className="mt-2 block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-line [&::-moz-progress-bar]:bg-fill [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-fill"
            />
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".apk"
          aria-label="APK file"
          className="hidden"
          onChange={(event) => {
            choose(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        {progress !== null ? (
          <Button variant="secondary" size="sm" onClick={props.onCancel}>
            Cancel upload
          </Button>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
            {file ? 'Choose another file' : 'Choose file'}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
