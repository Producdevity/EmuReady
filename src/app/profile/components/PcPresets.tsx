import { Monitor, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  ActionMenu,
  ActionMenuItem,
  Button,
  Card,
  DialogPresence,
  EmptyState,
  IconTile,
  List,
  ListRow,
  ListSkeleton,
  LoadError,
  Section,
  useConfirmDialog,
} from '@/components/ui'
import { PC_OS_LABELS } from '@/data/pc-os'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { PcPresetDialog } from './PcPresetDialog'

const SHOWN_COUNT = 3

type PcPreset = RouterOutput['pcListings']['presets']['get'][number]

export function PcPresets() {
  const utils = api.useUtils()
  const confirm = useConfirmDialog()
  const query = api.pcListings.presets.get.useQuery({})
  const [isShowingAll, setIsShowingAll] = useState(false)
  const [openPreset, setOpenPreset] = useState<PcPreset | 'new' | null>(null)
  const remove = api.pcListings.presets.delete.useMutation({
    onSuccess: () => utils.pcListings.presets.get.invalidate(),
    onError: (error) => {
      toast.error(getErrorMessage(error, 'The preset could not be deleted'))
    },
  })

  async function confirmRemoval(preset: PcPreset) {
    const isConfirmed = await confirm({
      title: `Delete ${preset.name}?`,
      description: 'Reports you made with this preset stay as they are.',
      confirmText: 'Delete preset',
      confirmVariant: 'danger',
    })
    if (isConfirmed) remove.mutate({ id: preset.id })
  }

  if (query.isPending) return <ListSkeleton rows={3} />
  if (query.isError && !query.data) {
    return (
      <LoadError
        title="Your PC presets could not be loaded"
        error={query.error}
        onRetry={() => query.refetch()}
        isRetrying={query.isRefetching}
      />
    )
  }

  const shown = isShowingAll ? query.data : query.data.slice(0, SHOWN_COUNT)

  return (
    <Section
      title="PC presets"
      actions={
        <Button variant="secondary" size="sm" icon={Plus} onClick={() => setOpenPreset('new')}>
          Add preset
        </Button>
      }
    >
      {query.data.length === 0 ? (
        <Card>
          <EmptyState title="No PC presets yet" className="py-4" />
        </Card>
      ) : (
        <List>
          {shown.map((preset) => (
            <ListRow
              key={preset.id}
              leading={<IconTile icon={Monitor} />}
              title={preset.name}
              detail={[
                graphicsLabel(preset.gpu),
                brandedName(preset.cpu),
                `${preset.memorySize} GB`,
                `${PC_OS_LABELS[preset.os]} ${preset.osVersion}`,
              ].join(', ')}
              trailing={
                <ActionMenu label={`Actions for ${preset.name}`} variant="ghost">
                  <ActionMenuItem
                    icon={Pencil}
                    label="Edit"
                    onSelect={() => setOpenPreset(preset)}
                  />
                  <ActionMenuItem
                    icon={Trash2}
                    label="Delete"
                    isDanger
                    disabled={remove.isPending}
                    onSelect={() => void confirmRemoval(preset)}
                  />
                </ActionMenu>
              }
            />
          ))}
          {query.data.length > SHOWN_COUNT && (
            <li>
              <button
                type="button"
                aria-expanded={isShowingAll}
                onClick={() => setIsShowingAll(!isShowingAll)}
                className="min-h-13 w-full cursor-pointer rounded-b-[inherit] font-semibold text-accent hover:bg-accent/5"
              >
                {isShowingAll ? 'Show fewer presets' : `Show all ${query.data.length} presets`}
              </button>
            </li>
          )}
        </List>
      )}
      <p className="mt-3 px-1 text-sm text-soft">
        A preset fills in the hardware when you add a PC Report.
      </p>
      <DialogPresence>
        {openPreset && (
          <PcPresetDialog
            preset={openPreset === 'new' ? null : openPreset}
            onClose={() => setOpenPreset(null)}
          />
        )}
      </DialogPresence>
    </Section>
  )
}
