import { Plus } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { useViewer } from '@/hooks/useViewer'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

export function AddGameLink() {
  const viewer = useViewer()
  if (!viewer) return null

  const href = roleIncludesRole(viewer.role, Role.MODERATOR) ? '/games/new' : '/games/new/search/v2'

  return (
    <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-3">
      <span className="text-soft">The game is not in the list?</span>
      <Button asChild variant="secondary" size="sm" icon={Plus}>
        <Link href={href}>Add a game</Link>
      </Button>
    </div>
  )
}
