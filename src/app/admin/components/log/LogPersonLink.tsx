import Link from 'next/link'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'

interface Props {
  person: { id: string; name: string | null; email: string | null }
}

export function LogPersonLink(props: Props) {
  const { id, name, email } = props.person

  return (
    <Link href={`${ADMIN_ROUTES.USERS}/${id}`} className="text-accent hover:underline">
      {[name, email].filter(Boolean).join(', ') || 'No name'}
    </Link>
  )
}
