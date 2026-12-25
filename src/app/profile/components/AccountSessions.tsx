import { Monitor, Smartphone } from 'lucide-react'
import {
  Badge,
  Button,
  IconTile,
  List,
  ListRow,
  ListSkeleton,
  LoadError,
  LocalizedDate,
  Section,
  useConfirmDialog,
} from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'

export function AccountSessions() {
  const utils = api.useUtils()
  const confirm = useConfirmDialog()
  const query = api.account.getSessions.useQuery()
  const revoke = api.account.revokeSession.useMutation({
    onSuccess: () => {
      toast.success('The device is signed out')
      return utils.account.getSessions.invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'The device could not be signed out'))
    },
  })

  async function signOut(sessionId: string, name: string) {
    const isConfirmed = await confirm({
      title: `Sign out ${name}?`,
      description: 'You need to sign in again on that device.',
      confirmText: 'Sign out',
    })
    if (isConfirmed) revoke.mutate({ sessionId })
  }

  return (
    <Section title="Sessions">
      {query.isPending ? (
        <ListSkeleton rows={2} />
      ) : query.isError && !query.data ? (
        <LoadError
          title="Your sessions could not be loaded"
          error={query.error}
          onRetry={() => query.refetch()}
          isRetrying={query.isRefetching}
        />
      ) : (
        <List>
          {query.data.sessions.map((session) => {
            const { browserName, deviceType, isMobile } = session.latestActivity ?? {}
            const name = [browserName ?? 'Unknown browser', deviceType].filter(Boolean).join(' on ')
            const isCurrent = session.id === query.data.currentSessionId

            return (
              <ListRow
                key={session.id}
                leading={<IconTile icon={isMobile ? Smartphone : Monitor} />}
                title={name}
                detail={
                  isCurrent ? (
                    'This device'
                  ) : (
                    <>
                      Active{' '}
                      <LocalizedDate date={new Date(session.lastActiveAt)} format="timeAgo" />
                    </>
                  )
                }
                trailing={
                  isCurrent ? (
                    <Badge variant="success">Current</Badge>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={revoke.isPending}
                      onClick={() => void signOut(session.id, name)}
                    >
                      Sign out <span className="sr-only">{name}</span>
                    </Button>
                  )
                }
              />
            )
          })}
        </List>
      )}
    </Section>
  )
}
