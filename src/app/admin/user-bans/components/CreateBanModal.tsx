'use client'

import { useUser } from '@clerk/nextjs'
import { AlertTriangle, ExternalLink, Search, ShieldOff } from 'lucide-react'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import {
  Autocomplete,
  Badge,
  Button,
  Checkbox,
  Input,
  Modal,
  ModalCommonButton,
  Select,
  type SelectChoice,
  TextArea,
} from '@/components/ui'
import { CHAR_LIMITS } from '@/data/constants'
import { type UserOption, useUserOptions } from '@/features/users/client/hooks/useUserOptions'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { type RouterInput } from '@/types/trpc'
import { formatUserRole } from '@/utils/format'
import getErrorMessage from '@/utils/getErrorMessage'
import { canBanUser, hasAllPermissions, PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'

const COMMON_BAN_REASONS = [
  'Spam',
  'Harassment',
  'Multiple accounts',
  'Vote manipulation',
  'Inappropriate content',
  'Bot/automated activity',
]

type BanDuration = 'permanent' | 'temporary'

const BAN_DURATIONS: SelectChoice<BanDuration>[] = [
  { value: 'permanent', label: 'Permanent ban' },
  { value: 'temporary', label: 'Temporary ban' },
]

interface Props {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  userId?: string
}

type BanTarget = Pick<UserOption['user'], 'id' | 'name' | 'role'> & { email?: string }

function CreateBanModal(props: Props) {
  const mutation = api.userBans.create.useMutation()
  function closeModal() {
    if (!mutation.isPending) props.onClose()
  }
  return (
    <CreateBanForm
      key={`${props.isOpen}:${props.userId ?? 'search'}`}
      {...props}
      onClose={closeModal}
      mutation={mutation}
    />
  )
}

type FormProps = Props & { mutation: ReturnType<typeof api.userBans.create.useMutation> }

function CreateBanForm(props: FormProps) {
  const active = useRef(false)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const { user: clerkUser } = useUser()
  const fieldId = useId()
  const userOptions = useUserOptions()
  const [chosenUser, setChosenUser] = useState<BanTarget | null>(null)
  const [reason, setReason] = useState('')
  const [notes, setNotes] = useState('')
  const [duration, setDuration] = useState<BanDuration>('permanent')
  const [expirationDate, setExpirationDate] = useState('')
  const [expirationTime, setExpirationTime] = useState('23:59')
  const [nullifyVotes, setNullifyVotes] = useState(false)

  const currentUserQuery = api.users.me.useQuery(undefined, {
    enabled: !!clerkUser,
  })

  const canManageUserBans = hasAllPermissions(currentUserQuery.data?.permissions, [
    PERMISSIONS.MANAGE_USER_BANS,
  ])

  const preselectedUserQuery = api.users.getUserById.useQuery(
    { userId: props.userId ?? '' },
    { enabled: Boolean(props.userId) },
  )
  const preselectedUser = preselectedUserQuery.data
  const selectedUser: BanTarget | null = props.userId
    ? preselectedUser?.id === props.userId && preselectedUser.name
      ? preselectedUser
      : null
    : chosenUser
  const canBanSelected =
    selectedUser !== null && canBanUser(currentUserQuery.data?.role, selectedUser.role)
  const isPermanent = duration === 'permanent'

  const createBanMutation = props.mutation

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault()
    if (createBanMutation.isPending) return

    if (!selectedUser) {
      toast.error('Please select a user to ban')
      return
    }

    if (!canBanSelected) {
      toast.error(`You cannot ban users with ${selectedUser.role} role or higher`)
      return
    }

    if (!reason.trim()) {
      toast.error('Please provide a reason for the ban')
      return
    }

    let expiresAt: Date | null = null
    if (!isPermanent) {
      if (!expirationDate) {
        toast.error('Please select an expiration date for temporary ban')
        return
      }

      const expirationDateTime = new Date(`${expirationDate}T${expirationTime}`)
      if (expirationDateTime <= new Date()) {
        toast.error('Expiration date must be in the future')
        return
      }

      expiresAt = expirationDateTime
    }

    try {
      await createBanMutation.mutateAsync({
        userId: selectedUser.id,
        reason: reason.trim(),
        notes: notes.trim() || undefined,
        expiresAt: expiresAt || undefined,
        nullifyVotes,
      } satisfies RouterInput['userBans']['create'])
      toast.success('User banned successfully!')
      props.onSuccess()
      if (active.current) props.onClose()
    } catch (error) {
      toast.error(`Failed to ban user: ${getErrorMessage(error)}`)
      logger.error('Failed to create user ban:', error)
    }
  }

  const minDate = new Date().toISOString().split('T')[0]

  if (props.isOpen && currentUserQuery.isSuccess && !canManageUserBans) {
    return (
      <Modal isOpen={props.isOpen} onClose={props.onClose} title="Access Denied" size="sm">
        <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
          <ShieldOff className="w-12 h-12 text-red-500 mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            Insufficient Permissions
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
            You must have at least {formatUserRole(Role.MODERATOR)} role to ban users.
          </p>
          <Button variant="outline" onClick={props.onClose}>
            Close
          </Button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      title="Create User Ban"
      size="lg"
      closeOnEscape={!createBanMutation.isPending}
      hideCloseButton={createBanMutation.isPending}
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="text-sm font-medium text-amber-800 dark:text-amber-200 mb-1">
                Warning: User Ban Action
              </h4>
              <p className="text-sm text-amber-700 dark:text-amber-300">
                Banning a user will prevent them from accessing the platform and hide their content
                from other users (shadow ban). This action should be used carefully and with proper
                justification.
              </p>
            </div>
          </div>
        </div>

        <div>
          {!props.userId && (
            <Autocomplete
              label="User to ban *"
              options={userOptions}
              value={chosenUser?.id}
              onChange={(_, option) => setChosenUser(option?.user ?? null)}
              placeholder="Search users by name or email..."
              leftIcon={<Search className="size-5" />}
              aria-required
            />
          )}
          {selectedUser && (
            <div className="mt-2 p-3 bg-gray-50 dark:bg-gray-800 rounded border">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-gray-900 dark:text-white">
                    {selectedUser.name || 'Unknown'}
                  </div>
                  {selectedUser.email && (
                    <div className="text-sm text-gray-600 dark:text-gray-400">
                      {selectedUser.email}
                    </div>
                  )}
                  <div className="flex items-center gap-3 mt-1">
                    <a
                      href={`/users/${selectedUser.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      View Profile
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={`${ADMIN_ROUTES.USERS}?userId=${selectedUser.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Admin Details
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
                <Badge>{formatUserRole(selectedUser.role)}</Badge>
              </div>
              {!canBanSelected && (
                <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
                  You can&apos;t ban a user with the role {formatUserRole(selectedUser.role)}.
                </p>
              )}
              {canBanSelected && selectedUser.role !== Role.USER && (
                <div className="mt-2 p-2 bg-amber-100 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded">
                  <p className="text-xs text-amber-800 dark:text-amber-200">
                    <strong>Warning:</strong> This user is a {formatUserRole(selectedUser.role)}.
                    Banning them will remove their ability to perform administrative actions.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor={`${fieldId}-reason`}
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
          >
            Reason for ban *
          </label>
          <p
            id={`${fieldId}-reason-help`}
            className="text-xs text-gray-500 dark:text-gray-400 mb-2"
          >
            Internal only, not visible to the banned user
          </p>
          <TextArea
            id={`${fieldId}-reason`}
            aria-describedby={`${fieldId}-reason-help`}
            value={reason}
            onChange={(ev) => setReason(ev.target.value)}
            placeholder="Provide a clear reason for banning this user..."
            rows={3}
            maxLength={CHAR_LIMITS.BAN_NOTES}
            required
          />
          <div className="mt-1 text-xs text-gray-500 dark:text-gray-400 text-right">
            {reason.length}/{CHAR_LIMITS.BAN_NOTES} characters
          </div>
          <div className="flex flex-wrap gap-1 mt-2">
            {COMMON_BAN_REASONS.map((preset) => (
              <ModalCommonButton
                key={preset}
                onClick={setReason}
                label={preset}
                isSelected={reason === preset}
              />
            ))}
          </div>
        </div>

        <div>
          <Select
            label="Ban duration"
            options={BAN_DURATIONS}
            value={duration}
            onChange={setDuration}
          />
          {!isPermanent && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`${fieldId}-date`}
                  className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                >
                  Expiration date
                </label>
                <Input
                  id={`${fieldId}-date`}
                  type="date"
                  value={expirationDate}
                  onChange={(ev) => setExpirationDate(ev.target.value)}
                  min={minDate}
                  required
                />
              </div>
              <div>
                <label
                  htmlFor={`${fieldId}-time`}
                  className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                >
                  Expiration time
                </label>
                <Input
                  id={`${fieldId}-time`}
                  type="time"
                  value={expirationTime}
                  onChange={(ev) => setExpirationTime(ev.target.value)}
                  required
                />
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Checkbox
            label="Nullify all votes by this user"
            aria-describedby={`${fieldId}-nullify-help`}
            checked={nullifyVotes}
            onChange={(ev) => setNullifyVotes(ev.target.checked)}
          />
          <p id={`${fieldId}-nullify-help`} className="text-xs text-gray-500 dark:text-gray-400">
            Removes all votes cast by this user, recalculates the scores of the affected reports and
            reverses the effects on trust scores. Nullified votes are kept for investigation.
          </p>
          {selectedUser && (
            <a
              href={`${ADMIN_ROUTES.VOTE_INVESTIGATION}?userId=${selectedUser.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs text-blue-600 dark:text-blue-400 hover:underline"
            >
              View voting patterns for this user
            </a>
          )}
        </div>

        <div>
          <label
            htmlFor={`${fieldId}-notes`}
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
          >
            Internal notes (optional)
          </label>
          <p id={`${fieldId}-notes-help`} className="text-xs text-gray-500 dark:text-gray-400 mb-2">
            For moderation records only
          </p>
          <TextArea
            id={`${fieldId}-notes`}
            aria-describedby={`${fieldId}-notes-help`}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any additional context or notes about this ban..."
            rows={3}
            maxLength={CHAR_LIMITS.NOTES}
          />
          <div className="mt-1 text-xs text-gray-500 dark:text-gray-400 text-right">
            {notes.length}/{CHAR_LIMITS.NOTES} characters
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
          <Button
            type="button"
            variant="ghost"
            onClick={props.onClose}
            disabled={createBanMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="danger"
            disabled={!canBanSelected || !reason.trim() || createBanMutation.isPending}
            isLoading={createBanMutation.isPending}
          >
            {isPermanent ? 'Ban User Permanently' : 'Ban User Temporarily'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default CreateBanModal
