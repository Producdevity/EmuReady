'use client'

import { Copy, ExternalLink, ShieldOff } from 'lucide-react'
import { useId, useRef, useMemo, useState } from 'react'
import { type UserBanWithDetails } from '@/app/admin/user-bans/types'
import { Button, Modal, Badge, LocalizedDate, TextArea, useConfirmDialog } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'

interface Props {
  isOpen: boolean
  onClose: () => void
  ban?: UserBanWithDetails
}

function BanDetailsModal(props: Props) {
  return (
    <Modal isOpen={props.isOpen} onClose={props.onClose} title="Ban Details" size="lg">
      {props.ban ? <BanDetailsContent ban={props.ban} onClose={props.onClose} /> : null}
    </Modal>
  )
}

function BanDetailsContent(props: { ban: UserBanWithDetails; onClose: () => void }) {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const confirm = useConfirmDialog()
  const utils = api.useUtils()
  const unbanNotesRef = useRef<string>('')
  const unbanNotesId = useId()

  const reportsQuery = api.userBans.getUserReports.useQuery(
    { userId: props.ban.user.id },
    { enabled: true },
  )

  const liftBan = api.userBans.lift.useMutation({
    onSuccess: () => {
      utils.userBans.get.invalidate().catch(console.error)
      utils.userBans.stats.invalidate().catch(console.error)
    },
  })

  const copyToClipboard = async (text?: string, label?: string) => {
    if (!text) return toast.warning('No value to copy')
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(text)
      toast.success(`${label ?? text} copied to clipboard`)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      toast.error('Failed to copy to clipboard')
    }
  }

  const [now] = useState(() => new Date())

  const banBadge = useMemo(() => {
    if (!props.ban.isActive) return { label: 'Lifted', variant: 'default' as const }

    if (props.ban.expiresAt && new Date(props.ban.expiresAt) <= now) {
      return { label: 'Expired', variant: 'warning' as const }
    }
    if (props.ban.expiresAt) return { label: 'Temporary', variant: 'danger' as const }

    return { label: 'Permanent', variant: 'danger' as const }
  }, [props.ban, now])

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">Ban Status</h3>
          <div className="flex items-center gap-2">
            <Badge variant={banBadge.variant}>{banBadge.label}</Badge>
            {props.ban.isActive && props.ban.expiresAt && (
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Expires: <LocalizedDate date={props.ban.expiresAt} format="date" />
              </span>
            )}
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">Banned User</h3>
          <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded">
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Name
                </dt>
                <dd className="text-sm text-gray-900 dark:text-white">
                  {props.ban.user.name || 'Unknown'}
                </dd>
              </div>
              <div>
                <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Email
                </dt>
                <dd className="text-sm text-gray-900 dark:text-white">{props.ban.user.email}</dd>
              </div>
              <div>
                <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Role
                </dt>
                <dd>
                  <Badge>{props.ban.user.role}</Badge>
                </dd>
              </div>
              <div>
                <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  User ID
                </dt>
                <dd className="flex items-center gap-2">
                  <span className="text-sm font-mono text-gray-600 dark:text-gray-400">
                    {props.ban.user.id.slice(0, 8)}...
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={Copy}
                    onClick={() => copyToClipboard(props.ban.user.id, 'User ID')}
                    className={`p-1 h-6 w-6 ${copiedId === props.ban.user.id ? 'text-green-600' : ''}`}
                  />
                </dd>
              </div>
              {props.ban.user.createdAt && (
                <div className="col-span-2">
                  <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Member Since
                  </dt>
                  <dd className="text-sm text-gray-600 dark:text-gray-400">
                    <LocalizedDate date={props.ban.user.createdAt} format="date" />
                  </dd>
                </div>
              )}
            </dl>
            <div className="mt-4 flex gap-2">
              <Button
                size="sm"
                variant="outline"
                icon={ExternalLink}
                onClick={() => {
                  window.open(`/admin/users?search=${props.ban.user.email}`, '_blank')
                }}
              >
                View in User Management
              </Button>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">Ban Details</h3>
          <div className="space-y-4">
            <dl>
              <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Reason
              </dt>
              <dd className="text-sm text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-3 rounded">
                {props.ban.reason}
              </dd>
            </dl>
            {props.ban.notes && (
              <dl>
                <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Additional Notes
                </dt>
                <dd className="text-sm text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-3 rounded">
                  {props.ban.notes}
                </dd>
              </dl>
            )}
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Duration
                </dt>
                <dd className="text-sm text-gray-600 dark:text-gray-400">
                  {props.ban.expiresAt ? 'Temporary' : 'Permanent'}
                </dd>
              </div>
              {props.ban.expiresAt && (
                <div>
                  <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Expires On
                  </dt>
                  <dd className="text-sm text-gray-600 dark:text-gray-400">
                    <LocalizedDate date={props.ban.expiresAt} format="dateTime" />
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
            Reports Against User’s Content
          </h3>
          {reportsQuery.isPending ? (
            <p className="text-sm text-gray-600 dark:text-gray-400">Loading reports…</p>
          ) : reportsQuery.error ? (
            <p className="text-sm text-red-600 dark:text-red-400">
              Failed to load reports: {getErrorMessage(reportsQuery.error)}
            </p>
          ) : (
            <div className="space-y-4">
              <div>
                <h4 className="font-medium text-gray-800 dark:text-gray-200 mb-2">
                  Flags on Handheld Reports
                </h4>
                {reportsQuery.data && reportsQuery.data.listingReports.length > 0 ? (
                  <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {reportsQuery.data.listingReports.map(
                      (r: RouterOutput['userBans']['getUserReports']['listingReports'][0]) => (
                        <li
                          key={r.id}
                          className="p-3 bg-gray-50 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-sm">
                              <Badge variant="info">{r.status}</Badge>
                              <span className="font-medium">{r.reason}</span>
                              <span className="text-gray-500 dark:text-gray-400">
                                for game “{r.listing.game.title}”
                              </span>
                            </div>
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              <LocalizedDate date={r.createdAt} format="dateTime" />
                            </span>
                          </div>
                          {r.description && (
                            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                              {r.description}
                            </p>
                          )}
                        </li>
                      ),
                    )}
                  </ul>
                ) : (
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    No handheld reports were flagged.
                  </p>
                )}
              </div>
              <div>
                <h4 className="font-medium text-gray-800 dark:text-gray-200 mb-2">
                  Flags on PC Reports
                </h4>
                {reportsQuery.data && reportsQuery.data.pcListingReports.length > 0 ? (
                  <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {reportsQuery.data.pcListingReports.map(
                      (r: RouterOutput['userBans']['getUserReports']['pcListingReports'][0]) => (
                        <li
                          key={r.id}
                          className="p-3 bg-gray-50 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-sm">
                              <Badge variant="info">{r.status}</Badge>
                              <span className="font-medium">{r.reason}</span>
                              <span className="text-gray-500 dark:text-gray-400">
                                for game “{r.pcListing.game.title}”
                              </span>
                            </div>
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              <LocalizedDate date={r.createdAt} format="dateTime" />
                            </span>
                          </div>
                          {r.description && (
                            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                              {r.description}
                            </p>
                          )}
                        </li>
                      ),
                    )}
                  </ul>
                ) : (
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    No PC reports were flagged.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
            Administrative Information
          </h3>
          <dl className="grid grid-cols-2 gap-4">
            <div>
              <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Banned By
              </dt>
              <dd className="text-sm text-gray-600 dark:text-gray-400">
                {props.ban.bannedBy ? props.ban.bannedBy.name || 'Unknown' : 'Deleted account'}
              </dd>
            </div>
            <div>
              <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Banned On
              </dt>
              <dd className="text-sm text-gray-600 dark:text-gray-400">
                <LocalizedDate date={props.ban.bannedAt} format="dateTime" />
              </dd>
            </div>
            {props.ban.unbannedBy && (
              <>
                <div>
                  <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Unbanned By
                  </dt>
                  <dd className="text-sm text-gray-600 dark:text-gray-400">
                    {props.ban.unbannedBy.name || 'Unknown'}
                  </dd>
                </div>
                <div>
                  <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Unbanned On
                  </dt>
                  <dd className="text-sm text-gray-600 dark:text-gray-400">
                    {props.ban.unbannedAt ? (
                      <LocalizedDate date={props.ban.unbannedAt} format="dateTime" />
                    ) : (
                      'N/A'
                    )}
                  </dd>
                </div>
              </>
            )}
            <div>
              <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Ban ID
              </dt>
              <dd className="flex items-center gap-2">
                <span className="text-sm font-mono text-gray-600 dark:text-gray-400">
                  {props.ban.id.slice(0, 8)}...
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Copy}
                  onClick={() => copyToClipboard(props.ban.id, 'Ban ID')}
                  className={`p-1 h-6 w-6 ${copiedId === props.ban.id ? 'text-green-600' : ''}`}
                />
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="flex justify-between mt-6">
        <div className="flex-1 max-w-sm">
          {props.ban.isActive && (
            <div className="space-y-2">
              <label
                htmlFor={unbanNotesId}
                className="block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Unban Notes (optional)
              </label>
              <TextArea
                id={unbanNotesId}
                placeholder="Reason for lifting this ban…"
                rows={3}
                onChange={(e) => (unbanNotesRef.current = e.target.value)}
              />
            </div>
          )}
        </div>
        <div className="flex gap-2">
          {props.ban.isActive && (
            <Button
              variant="default"
              icon={ShieldOff}
              onClick={async () => {
                const ok = await confirm({
                  title: 'Lift this ban?',
                  description: 'This will mark the ban as inactive and record the unban time.',
                  confirmText: 'Lift Ban',
                })
                if (!ok) return
                liftBan
                  .mutateAsync({ id: props.ban.id, notes: unbanNotesRef.current || undefined })
                  .then(() => props.onClose())
                  .catch((err) => toast.error(`Failed to lift ban: ${getErrorMessage(err)}`))
              }}
              isLoading={liftBan.isPending}
            >
              Lift Ban
            </Button>
          )}
          <Button variant="outline" onClick={props.onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  )
}

export default BanDetailsModal
