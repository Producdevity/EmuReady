import { useClerk, useUser } from '@clerk/nextjs'
import { Pencil } from 'lucide-react'
import { Avatar } from '@/components/ui'

interface Props {
  name: string | null
}

export function ProfilePicture(props: Props) {
  const { user } = useUser()
  const { openUserProfile } = useClerk()

  return (
    <button
      type="button"
      aria-label="Change profile picture"
      onClick={() => openUserProfile()}
      className="group relative shrink-0 cursor-pointer rounded-full"
    >
      <Avatar name={props.name} src={user?.imageUrl} size="lg" />
      <span className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full bg-card-face shadow-raised group-hover:shadow-floating">
        <Pencil aria-hidden className="size-4" />
      </span>
    </button>
  )
}
