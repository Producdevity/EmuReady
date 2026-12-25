import { useState } from 'react'
import { capitalize } from 'remeda'
import { BadgeDot } from '@/app/admin/badges/components/BadgeDot'
import { useBadgeOptions } from '@/app/admin/users/useBadgeOptions'
import { getUserName } from '@/app/admin/utils/user-name'
import { AdminErrorState, FormDialog } from '@/components/admin'
import {
  Autocomplete,
  Button,
  FormField,
  List,
  ListRow,
  ListSkeleton,
  LocalizedDate,
  Select,
} from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { runWithToast } from '@/utils/runWithToast'
import { TailwindColor } from '@orm'

const COLOR_OPTIONS = Object.values(TailwindColor).map((value) => ({
  value,
  label: capitalize(value),
}))

interface Props {
  user: { id: string; name: string | null; email: string }
  onClose: () => void
}

export function BadgesDialog(props: Props) {
  const { user } = props
  const name = getUserName(user)
  const utils = api.useUtils()
  const badgesQuery = api.badges.getUserBadges.useQuery({ userId: user.id })
  const badgeOptions = useBadgeOptions()
  const [badgeId, setBadgeId] = useState<string | null>(null)
  const [color, setColor] = useState<TailwindColor>(TailwindColor.blue)

  async function refresh() {
    await Promise.all([utils.badges.invalidate(), utils.users.invalidate()])
  }

  const assign = api.badges.assignToUser.useMutation({
    onSuccess: async () => {
      toast.success(`${name} has the badge`)
      setBadgeId(null)
      await refresh()
    },
  })
  const remove = api.badges.removeFromUser.useMutation()

  async function removeBadge(userBadgeId: string, badgeName: string) {
    await runWithToast(async () => {
      await remove.mutateAsync({ userId: user.id, userBadgeId })
      return `${badgeName} removed`
    }, `Failed to remove ${badgeName}`)
    await refresh()
  }

  return (
    <FormDialog
      title={`Badges of ${name}`}
      submitLabel="Give badge"
      cancelLabel="Done"
      isSaving={assign.isPending || remove.isPending}
      isSubmitDisabled={!badgeId || !badgesQuery.data}
      error={assign.error ? getErrorMessage(assign.error, 'Failed to give the badge.') : undefined}
      onClose={props.onClose}
      onSubmit={() => {
        if (badgeId) assign.mutate({ userId: user.id, badgeId, color })
      }}
    >
      {badgesQuery.error && !badgesQuery.data ? (
        <AdminErrorState
          message={getErrorMessage(badgesQuery.error)}
          onRetry={() => void badgesQuery.refetch()}
        />
      ) : !badgesQuery.data ? (
        <ListSkeleton rows={2} />
      ) : badgesQuery.data.length === 0 ? (
        <p className="text-soft">No badges yet.</p>
      ) : (
        <List surface="flat" className="bg-ground">
          {badgesQuery.data.map((held) => (
            <ListRow
              key={held.id}
              title={held.badge.name}
              detail={
                <>
                  Given <LocalizedDate date={held.assignedAt} format="date" />
                </>
              }
              leading={
                <BadgeDot name={held.badge.name} color={held.color} icon={held.badge.icon} />
              }
              trailing={
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Remove ${held.badge.name}`}
                  onClick={() => void removeBadge(held.id, held.badge.name)}
                >
                  Remove
                </Button>
              }
            />
          ))}
        </List>
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField label="Badge">
          {(field) => (
            <Autocomplete
              {...field}
              aria-label="Badge"
              options={badgeOptions}
              value={badgeId}
              onChange={setBadgeId}
              placeholder="Choose a badge"
              searchPlaceholder="Search badges"
            />
          )}
        </FormField>
        <Select label="Color" options={COLOR_OPTIONS} value={color} onChange={setColor} />
      </div>
      <p className="flex items-center gap-3 text-sm text-soft">
        <BadgeDot name="A" color={color} />
        The color of the badge next to the name
      </p>
    </FormDialog>
  )
}
