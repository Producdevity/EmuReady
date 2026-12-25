import { addDays, endOfMinute, format, isValid, parseISO } from 'date-fns'
import { useState } from 'react'
import { SuggestionLinks } from '@/app/admin/components/catalog/SuggestionLinks'
import { useAdminUser } from '@/app/admin/users/useAdminUser'
import { getUserName } from '@/app/admin/utils/user-name'
import { FormDialog } from '@/components/admin'
import {
  Autocomplete,
  FormField,
  Input,
  SegmentedControl,
  SwitchField,
  TextArea,
} from '@/components/ui'
import { CHAR_LIMITS } from '@/data/constants'
import { useUserOptions } from '@/features/users/client/hooks/useUserOptions'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { formatCountLabel } from '@/utils/text'
import { BanTarget } from './BanTarget'
import { getBanObstacle } from './getBanObstacle'

const MAX_REASON_LENGTH = 500
const DEFAULT_BAN_DAYS = 30
const DATE_FORMAT = 'yyyy-MM-dd'
const LAST_MINUTE = '23:59'

const REASONS = [
  'Spam',
  'Harassment',
  'Multiple accounts',
  'Vote manipulation',
  'Inappropriate content',
  'Automated activity',
]

const LENGTH_OPTIONS = [
  { value: 'date', label: 'Until a date' },
  { value: 'permanent', label: 'Permanent' },
] as const

interface Props {
  /** The user to ban. Without it the dialog asks. */
  userId?: string
  onClose: () => void
}

export function BanUserDialog(props: Props) {
  const utils = api.useUtils()
  const userOptions = useUserOptions()
  const viewer = api.users.me.useQuery().data
  const [today] = useState(() => new Date())
  const [userId, setUserId] = useState(props.userId ?? null)
  const [reason, setReason] = useState('')
  const [length, setLength] = useState<'date' | 'permanent'>('date')
  const [lastDay, setLastDay] = useState(() =>
    format(addDays(today, DEFAULT_BAN_DAYS), DATE_FORMAT),
  )
  const [endTime, setEndTime] = useState(LAST_MINUTE)
  const [isNullifyingVotes, setIsNullifyingVotes] = useState(false)
  const [notes, setNotes] = useState('')

  const userQuery = useAdminUser(userId)
  const user = userQuery.data
  const obstacle = user ? getBanObstacle(viewer, user) : null
  const expiresAt = endOfMinute(parseISO(`${lastDay}T${endTime}`))
  const isDateMissing = length === 'date' && !(isValid(expiresAt) && expiresAt > today)

  const ban = api.userBans.create.useMutation({
    onSuccess: async () => {
      toast.success(user ? `${getUserName(user)} is banned` : 'User banned')
      await Promise.all([
        utils.userBans.invalidate(),
        utils.users.invalidate(),
        utils.voteInvestigation.invalidate(),
      ])
      props.onClose()
    },
  })

  return (
    <FormDialog
      title="Ban user"
      description="Others, except moderators, no longer see the reports, comments and profile. The user can no longer vote, save or follow, and pending reports cannot be approved."
      submitLabel="Ban user"
      submitVariant="danger"
      isSaving={ban.isPending}
      isSubmitDisabled={!user || obstacle !== null || !reason.trim() || isDateMissing}
      error={ban.error ? getErrorMessage(ban.error, 'Failed to ban the user.') : undefined}
      onClose={props.onClose}
      onSubmit={() => {
        if (!user) return
        ban.mutate({
          userId: user.id,
          reason: reason.trim(),
          notes: notes.trim() || undefined,
          expiresAt: length === 'date' ? expiresAt : undefined,
          nullifyVotes: isNullifyingVotes,
        })
      }}
    >
      {!props.userId && (
        <FormField label="User" isRequired>
          {(field) => (
            <Autocomplete
              {...field}
              aria-label="User"
              options={userOptions}
              value={userId}
              onChange={setUserId}
              placeholder="Choose a user"
              searchPlaceholder="Search name or email"
            />
          )}
        </FormField>
      )}
      {userId && <BanTarget query={userQuery} obstacle={obstacle} />}
      <div>
        <FormField
          label="Reason"
          hint={`Only staff can see it. ${reason.length} of ${MAX_REASON_LENGTH}`}
          isRequired
        >
          {(field) => (
            <TextArea
              {...field}
              rows={2}
              maxLength={MAX_REASON_LENGTH}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          )}
        </FormField>
        <SuggestionLinks label="Common reasons" suggestions={REASONS} onPick={setReason} />
      </div>
      <div className="space-y-4">
        <SegmentedControl
          label="Length"
          options={LENGTH_OPTIONS}
          value={length}
          onChange={setLength}
        />
        {length === 'date' && (
          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Last day"
              error={isDateMissing ? 'Choose a time in the future' : undefined}
              isRequired
            >
              {(field) => (
                <Input
                  {...field}
                  type="date"
                  min={format(today, DATE_FORMAT)}
                  value={lastDay}
                  onChange={(event) => setLastDay(event.target.value)}
                />
              )}
            </FormField>
            <FormField label="Until" isRequired>
              {(field) => (
                <Input
                  {...field}
                  type="time"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                />
              )}
            </FormField>
          </div>
        )}
      </div>
      <SwitchField
        label="Do not count the votes of this user"
        hint={`${
          user
            ? `${formatCountLabel('vote', user._count.votes)} on reports, and all votes on comments.`
            : 'Votes on reports and comments.'
        } Trust from these votes is reversed.`}
        checked={isNullifyingVotes}
        onChange={setIsNullifyingVotes}
      />
      <FormField label="Staff note" note="optional">
        {(field) => (
          <TextArea
            {...field}
            rows={2}
            maxLength={CHAR_LIMITS.NOTES}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        )}
      </FormField>
    </FormDialog>
  )
}
