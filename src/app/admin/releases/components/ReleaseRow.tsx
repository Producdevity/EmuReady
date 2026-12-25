import { ChevronDown, CloudUpload, Copy, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { ActionMenu, ActionMenuItem, Button, LocalizedDate } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type RouterOutput } from '@/types/trpc'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { bytesToHuman } from '@/utils/text'

export type AdminRelease = RouterOutput['adminReleases']['list'][number]

const PUBLIC_BASE = process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL

interface Props {
  release: AdminRelease
  isOpenAtFirst: boolean
  isPublishing: boolean
  onPublish: () => void
  onDelete: () => void
}

export function ReleaseRow(props: Props) {
  const { release } = props
  const detailsId = useId()
  const [isOpen, setIsOpen] = useState(props.isOpenAtFirst)
  const name = release.versionName
  const facts = [
    release.channel === 'stable' ? 'Stable' : 'Beta',
    `build ${release.versionCode}`,
    bytesToHuman(Number(release.sizeBytes)),
  ].filter(Boolean)
  const copies = [
    { label: 'File', value: release.fileKey },
    { label: 'SHA-256', value: release.fileSha256 },
    ...(PUBLIC_BASE ? [{ label: 'Address', value: `${PUBLIC_BASE}/${release.fileKey}` }] : []),
  ]

  return (
    <li>
      <div className="flex min-h-16 items-center gap-2 pr-4 desk:pr-5">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={detailsId}
          onClick={() => setIsOpen(!isOpen)}
          className="flex min-h-16 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2.5 pl-4 text-left desk:pl-5"
        >
          <ChevronDown
            aria-hidden
            className={cn('size-5 shrink-0 text-soft transition-transform', isOpen && 'rotate-180')}
          />
          <span className="min-w-0">
            <span className="block font-semibold wrap-anywhere">{name}</span>
            <span className="block text-sm text-soft">
              {`${facts.join(', ')}, `}
              <LocalizedDate date={release.createdAt} format="date" />
            </span>
          </span>
        </button>
        <Button
          variant="secondary"
          size="sm"
          disabled={props.isPublishing}
          onClick={props.onPublish}
          aria-label={`Publish ${name}`}
          className="max-sm:hidden"
        >
          Publish
        </Button>
        <ActionMenu label={`Actions for ${name}`} variant="ghost">
          <ActionMenuItem icon={CloudUpload} label="Publish" onSelect={props.onPublish} />
          <ActionMenuItem icon={Trash2} label="Delete" isDanger onSelect={props.onDelete} />
        </ActionMenu>
      </div>
      {isOpen && (
        <div id={detailsId} className="px-4 pb-4 desk:px-5">
          <dl className="space-y-1.5">
            {copies.map((copy) => (
              <div key={copy.label} className="flex items-center gap-4">
                <dt className="w-20 shrink-0 text-soft">{copy.label}</dt>
                <dd className="min-w-0 flex-1">
                  <button
                    type="button"
                    aria-label={`Copy ${copy.label}`}
                    title={copy.value}
                    onClick={() => copyToClipboard(copy.value, copy.label)}
                    className="flex min-h-11 w-full cursor-pointer items-center justify-end gap-2 text-accent"
                  >
                    <span className="truncate">{copy.value}</span>
                    <Copy aria-hidden className="size-4 shrink-0" />
                  </button>
                </dd>
              </div>
            ))}
          </dl>
          {release.notes && (
            <p className="mt-2 text-sm wrap-anywhere whitespace-pre-line text-soft">
              {release.notes}
            </p>
          )}
        </div>
      )}
    </li>
  )
}
