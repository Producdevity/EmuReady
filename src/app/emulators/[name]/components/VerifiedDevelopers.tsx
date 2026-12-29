import Link from 'next/link'
import { Avatar, Section } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  developers: RouterOutput['emulators']['byId']['verifiedDevelopers']
}

export function VerifiedDevelopers(props: Props) {
  if (props.developers.length === 0) return null

  return (
    <Section title="Verified developers">
      <ul className="flex flex-wrap gap-x-6 gap-y-3">
        {props.developers.map(({ id, user }) => (
          <li key={id}>
            <Link
              href={`/users/${user.id}`}
              className="flex min-h-11 items-center gap-2.5 font-semibold hover:text-accent"
            >
              <Avatar name={user.name} src={user.profileImage} size="sm" />
              {user.name ?? 'Anonymous developer'}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  )
}
