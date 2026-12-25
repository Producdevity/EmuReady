'use client'

import { Plus } from 'lucide-react'
import { useState } from 'react'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { ManagedEmulatorState } from '@/app/admin/emulators/[emulatorId]/components/ManagedEmulatorState'
import { useManagedEmulator } from '@/app/admin/emulators/[emulatorId]/useManagedEmulator'
import { AdminErrorState, AdminPage, SplitView } from '@/components/admin'
import { Button, ListSkeleton, SegmentedControl, useConfirmDialog } from '@/components/ui'
import { ConfigJson } from '@/features/emulators/custom-field-config/client/admin/ConfigJson'
import { type CustomFieldOutput } from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { useEditedEntry } from '@/hooks/admin'
import { api } from '@/lib/api'
import { roleIncludesRole } from '@/utils/permission-system'
import { runWithToast } from '@/utils/runWithToast'
import { formatCountLabel } from '@/utils/text'
import { Role } from '@orm'
import { SettingForm } from './components/SettingForm'
import { SettingsBoard } from './components/SettingsBoard'
import { UseTemplatesDialog } from './components/UseTemplatesDialog'

const VIEWS = [
  { value: 'list', label: 'List' },
  { value: 'json', label: 'JSON' },
] as const

interface Props {
  emulatorId: string
}

export default function EmulatorCustomFieldsClientPage(props: Props) {
  const query = { emulatorId: props.emulatorId }
  const { query: emulatorQuery, viewer, canManage } = useManagedEmulator(props.emulatorId)
  const emulator = emulatorQuery.data
  const settingsQuery = api.customFieldDefinitions.getByEmulator.useQuery(query, {
    enabled: canManage,
  })
  const groupsQuery = api.customFieldCategories.getByEmulator.useQuery(query, {
    enabled: canManage,
  })
  const utils = api.useUtils()
  const confirm = useConfirmDialog()
  const openEntry = useEditedEntry(settingsQuery.data)
  const deleteSetting = api.customFieldDefinitions.delete.useMutation()
  const [view, setView] = useState<(typeof VIEWS)[number]['value']>('list')
  const [hasJsonDraft, setHasJsonDraft] = useState(false)
  const [newGroupId, setNewGroupId] = useState<string | null>(null)
  const [isUsingTemplates, setIsUsingTemplates] = useState(false)

  const settings = settingsQuery.data
  const groups = groupsQuery.data
  const { current, isNew } = openEntry
  const error = settingsQuery.error ?? groupsQuery.error

  async function refresh() {
    await Promise.all([
      utils.customFieldDefinitions.getByEmulator.invalidate(query),
      utils.customFieldCategories.getByEmulator.invalidate(query),
      utils.emulators.byId.invalidate({ id: props.emulatorId }),
    ])
  }

  async function addSetting(groupId: string | null) {
    const isOpen = isNew ? await openEntry.leave() : await openEntry.openNew()
    if (isOpen) setNewGroupId(groupId)
  }

  async function changeView(next: typeof view) {
    if (view === 'list' && !(await openEntry.leave())) return
    if (
      hasJsonDraft &&
      !(await confirm({
        title: 'Discard your changes to the JSON?',
        description: 'They are not saved.',
        confirmText: 'Discard changes',
        cancelText: 'Keep editing',
        confirmVariant: 'danger',
      }))
    )
      return
    setHasJsonDraft(false)
    setView(next)
  }

  async function remove(setting: CustomFieldOutput) {
    const confirmed = await confirm({
      title: `Delete ${setting.label}?`,
      description: 'You cannot undo this. A setting used in reports is not deleted.',
      confirmText: 'Delete setting',
      cancelText: 'Keep setting',
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    const succeeded = await runWithToast(async () => {
      await deleteSetting.mutateAsync({ id: setting.id })
      return `${setting.label} deleted`
    }, 'Failed to delete the setting')
    if (succeeded) openEntry.openNextAfter(setting.id)
    await refresh()
  }

  if (!emulator || !canManage) {
    return (
      <AdminPage
        title="Emulator settings"
        back={{ href: ADMIN_ROUTES.EMULATORS, label: 'Emulators' }}
      >
        <ManagedEmulatorState query={emulatorQuery} canManage={canManage} />
      </AdminPage>
    )
  }

  return (
    <AdminPage
      title={`${emulator.name} settings`}
      subtitle={
        settings && groups
          ? `${formatCountLabel('setting', settings.length)} in ${formatCountLabel('group', groups.length)}`
          : undefined
      }
      back={{ href: `${ADMIN_ROUTES.EMULATORS}/${emulator.id}`, label: emulator.name }}
      isHeaderHiddenOnPhone={view === 'list' && openEntry.openId !== null}
      actions={
        <>
          <SegmentedControl
            label="View"
            options={VIEWS}
            value={view}
            onChange={(next) => void changeView(next)}
          />
          {roleIncludesRole(viewer?.role, Role.SUPER_ADMIN) && view === 'list' && (
            <Button variant="secondary" icon={Plus} onClick={() => setIsUsingTemplates(true)}>
              Use templates
            </Button>
          )}
        </>
      }
    >
      {view === 'json' ? (
        <ConfigJson
          emulator={{ id: emulator.id, name: emulator.name }}
          onDraftChange={setHasJsonDraft}
          onSaved={() => void refresh()}
        />
      ) : settings && groups ? (
        <SplitView
          openId={openEntry.openId}
          onBack={openEntry.close}
          backLabel={`${emulator.name} settings`}
          detailId={current?.id}
          list={
            <SettingsBoard
              emulatorId={emulator.id}
              settings={settings}
              groups={groups}
              openId={isNew ? undefined : current?.id}
              onOpen={openEntry.open}
              onAdd={(groupId) => void addSetting(groupId)}
            />
          }
          detail={
            (current ?? isNew) && (
              <SettingForm
                key={current?.id ?? `new-${newGroupId}`}
                emulatorId={emulator.id}
                groups={groups}
                newGroupId={newGroupId}
                control={{
                  entry: current,
                  isInUse: false,
                  setHasChanges: openEntry.setHasChanges,
                  onCancel: openEntry.cancel,
                  onDelete: () => {
                    if (current) void remove(current)
                  },
                  onSaved: async (id) => {
                    await refresh()
                    if (isNew) openEntry.openSaved(id)
                  },
                }}
              />
            )
          }
        />
      ) : error ? (
        <AdminErrorState
          message={error.message}
          onRetry={() => {
            void settingsQuery.refetch()
            void groupsQuery.refetch()
          }}
        />
      ) : (
        <ListSkeleton rows={8} />
      )}
      {isUsingTemplates && settings && (
        <UseTemplatesDialog
          emulatorId={emulator.id}
          usedNames={new Set(settings.map((setting) => setting.name))}
          onAdded={refresh}
          onClose={() => setIsUsingTemplates(false)}
        />
      )}
    </AdminPage>
  )
}
