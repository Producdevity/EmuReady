import Link from 'next/link'
import { type UserProfile, type Viewer } from '@/app/users/[id]/user-profile'
import { Button, Card } from '@/components/ui'
import { useUserBlockActions } from '@/features/user-blocks/client/hooks/useUserBlockActions'
import { UserActions } from './UserActions'
import { UserHeading } from './UserHeading'

interface Props {
  user: UserProfile
  viewer: Viewer
}

/** What is left of a user page that is private or belongs to a blocked user. */
export function LimitedUser(props: Props) {
  const { user } = props
  const blocks = useUserBlockActions()
  const name = user.name ?? 'this user'

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      <UserHeading user={user} />
      {!user.blockedByViewer && (
        <div className="mt-4">
          <UserActions user={user} viewer={props.viewer} />
        </div>
      )}
      <Card className="mt-6 max-w-170 desk:p-8">
        <h2 className="text-section">
          {user.blockedByViewer ? `You blocked ${name}` : 'This profile is private'}
        </h2>
        <p className="mt-1 text-soft">
          {user.blockedByViewer
            ? 'You do not see each other’s reports, comments and votes.'
            : 'Only the name, picture and join date are shown.'}
        </p>
        {user.blockedByViewer ? (
          <Button
            className="mt-5 max-sm:w-full"
            isLoading={blocks.isPending}
            onClick={() => void blocks.unblock({ id: user.id, name: user.name })}
          >
            {`Unblock ${name}`}
          </Button>
        ) : (
          <Button asChild variant="secondary" className="mt-5 max-sm:w-full">
            <Link href="/">Go home</Link>
          </Button>
        )}
      </Card>
    </div>
  )
}
