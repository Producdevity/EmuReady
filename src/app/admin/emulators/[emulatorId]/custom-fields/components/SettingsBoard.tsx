import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  rectIntersection,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { GripVertical, Plus } from 'lucide-react'
import { useState } from 'react'
import { getDragAnnouncements } from '@/components/admin'
import { Button, useConfirmDialog } from '@/components/ui'
import {
  applyFieldOrder,
  getCategoryFields,
  moveField,
} from '@/features/emulators/custom-field-definitions/client/admin/field-order'
import { type CustomFieldOutput } from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import { runWithToast } from '@/utils/runWithToast'
import { getGroupDropId, getGroupSortId } from './drag-ids'
import { GroupDialog } from './GroupDialog'
import { SettingGroup } from './SettingGroup'

/** More groups than this wait behind a button. */
const FIRST_GROUPS = 3

type Group = RouterOutput['customFieldCategories']['getByEmulator'][number]

interface Props {
  emulatorId: string
  settings: CustomFieldOutput[]
  groups: Group[]
  openId: string | undefined
  onOpen: (settingId: string) => void
  /** Adds a setting to the group, or to none. */
  onAdd: (groupId: string | null) => void
}

/** The settings of an emulator in their groups. Settings and groups move by their handle. */
export function SettingsBoard(props: Props) {
  const { settings } = props
  const query = { emulatorId: props.emulatorId }
  const utils = api.useUtils()
  const confirm = useConfirmDialog()
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  /** The group to rename, or null to add one. */
  const [groupDialog, setGroupDialog] = useState<{ group: Group | null }>()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 3 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const deleteGroup = api.customFieldCategories.delete.useMutation()

  const reorderSettings = api.customFieldDefinitions.reorder.useMutation({
    scope: { id: 'custom-field-order' },
    onMutate: async (order) => {
      await utils.customFieldDefinitions.getByEmulator.cancel(query)
      utils.customFieldDefinitions.getByEmulator.setData(
        query,
        (current) => current && applyFieldOrder(current, order),
      )
    },
    onError: (error) => toast.error(error.message),
    onSettled: () => {
      const isLast = utils.customFieldDefinitions.reorder.isMutating() === 1
      if (isLast) return utils.customFieldDefinitions.getByEmulator.invalidate(query)
    },
  })
  const reorderGroups = api.customFieldCategories.updateOrder.useMutation({
    scope: { id: 'custom-field-category-order' },
    onMutate: async (order) => {
      await utils.customFieldCategories.getByEmulator.cancel(query)
      const positions = new Map(order.map((group) => [group.id, group.displayOrder]))
      utils.customFieldCategories.getByEmulator.setData(query, (current) =>
        current?.map((group) => ({
          ...group,
          displayOrder: positions.get(group.id) ?? group.displayOrder,
        })),
      )
    },
    onError: (error) => toast.error(error.message),
    onSettled: () => {
      const isLast = utils.customFieldCategories.updateOrder.isMutating() === 1
      if (isLast) return utils.customFieldCategories.getByEmulator.invalidate(query)
    },
  })

  const groups = [...props.groups].sort((a, b) => a.displayOrder - b.displayOrder)
  const ungrouped = getCategoryFields(settings, null)
  const activeSetting = settings.find((setting) => setting.id === activeId)
  const activeGroup = groups.find((group) => getGroupSortId(group.id) === activeId)
  const openGroupId = settings.find((setting) => setting.id === props.openId)?.categoryId
  const isAllShown =
    isExpanded ||
    groups.length <= FIRST_GROUPS ||
    groups.findIndex((group) => group.id === openGroupId) >= FIRST_GROUPS
  const shownGroups = isAllShown ? groups : groups.slice(0, FIRST_GROUPS)

  function getName(id: UniqueIdentifier) {
    const setting = settings.find((item) => item.id === id)
    if (setting) return setting.label
    if (id === getGroupDropId(null)) return 'No group'
    const group = groups.find((item) =>
      [getGroupSortId(item.id), getGroupDropId(item.id)].includes(String(id)),
    )
    return group && `Group ${group.name}`
  }

  function moveGroup(overId: UniqueIdentifier) {
    const from = groups.findIndex((group) => getGroupSortId(group.id) === activeId)
    const to = groups.findIndex((group) => getGroupSortId(group.id) === overId)
    if (from === -1 || to === -1 || from === to) return
    reorderGroups.mutate(
      arrayMove(groups, from, to).map((group, displayOrder) => ({ id: group.id, displayOrder })),
    )
  }

  function getDropTarget(overId: UniqueIdentifier) {
    const overSetting = settings.find((setting) => setting.id === overId)
    if (overSetting) return { categoryId: overSetting.categoryId, overFieldId: overSetting.id }
    if (overId === getGroupDropId(null)) return { categoryId: null }
    const group = groups.find((item) => getGroupDropId(item.id) === overId)
    return group && { categoryId: group.id }
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null)
    if (!event.over) return
    if (activeGroup) return moveGroup(event.over.id)

    const target = getDropTarget(event.over.id)
    const order = target && moveField(settings, String(event.active.id), target)
    if (order) reorderSettings.mutate({ emulatorId: props.emulatorId, ...order })
  }

  async function removeGroup(group: Group) {
    const count = getCategoryFields(settings, group.id).length
    const confirmed = await confirm({
      title: `Delete the group ${group.name}?`,
      description:
        count > 0
          ? count === 1
            ? 'The setting in it stays, without a group.'
            : `The ${count} settings in it stay, without a group.`
          : 'It has no settings.',
      confirmText: 'Delete group',
      cancelText: 'Keep group',
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    await runWithToast(async () => {
      await deleteGroup.mutateAsync({ id: group.id })
      return `${group.name} deleted`
    }, 'Failed to delete the group')
    await Promise.all([
      utils.customFieldCategories.getByEmulator.invalidate(query),
      utils.customFieldDefinitions.getByEmulator.invalidate(query),
    ])
  }

  function renderGroup(group: Group | null) {
    return (
      <SettingGroup
        key={group?.id ?? 'none'}
        group={group}
        settings={group ? getCategoryFields(settings, group.id) : ungrouped}
        openId={props.openId}
        isMovingGroup={Boolean(activeGroup)}
        onOpen={props.onOpen}
        onAdd={() => props.onAdd(group?.id ?? null)}
        onRename={() => setGroupDialog({ group })}
        onDelete={() => {
          if (group) void removeGroup(group)
        }}
      />
    )
  }

  return (
    <>
      <DndContext
        id="emulator-settings"
        sensors={sensors}
        collisionDetection={rectIntersection}
        accessibility={{ announcements: getDragAnnouncements(getName) }}
        onDragStart={(event) => setActiveId(event.active.id)}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={shownGroups.map((group) => getGroupSortId(group.id))}
          strategy={verticalListSortingStrategy}
        >
          {shownGroups.map(renderGroup)}
        </SortableContext>
        {(ungrouped.length > 0 || activeSetting) && renderGroup(null)}
        <DragOverlay dropAnimation={null}>
          {(activeGroup ?? activeSetting) && (
            <div className="flex max-w-xs cursor-grabbing items-center gap-2 rounded-list bg-surface p-3 font-semibold shadow-floating">
              <GripVertical aria-hidden className="size-5 shrink-0 text-soft" />
              <span className="truncate">{activeGroup?.name ?? activeSetting?.label}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <div className="flex flex-wrap gap-3">
        {!isAllShown && (
          <Button variant="secondary" onClick={() => setIsExpanded(true)}>
            {`Show all ${groups.length} groups`}
          </Button>
        )}
        <Button variant="secondary" icon={Plus} onClick={() => setGroupDialog({ group: null })}>
          Add group
        </Button>
        <Button variant="secondary" icon={Plus} onClick={() => props.onAdd(null)}>
          Add setting
        </Button>
      </div>
      {groupDialog && (
        <GroupDialog
          emulatorId={props.emulatorId}
          group={groupDialog.group}
          onClose={() => setGroupDialog(undefined)}
        />
      )}
    </>
  )
}
