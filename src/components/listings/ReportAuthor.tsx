'use client'

import Image from 'next/image'
import Link from 'next/link'
import { BannedUserBadge } from '@/components/ui/BannedUserBadge'

interface Author {
  id: string
  name: string | null
  profileImage?: string | null
  isBanned: boolean
}

interface Props {
  author: Author | null
  variant?: 'inline' | 'card'
}

export function ReportAuthor(props: Props) {
  const author = props.author
  const name = author?.name ?? 'Anonymous'

  if (props.variant === 'card') {
    return (
      <div className="flex flex-col items-center gap-2">
        <div className="relative w-16 h-16 rounded-full overflow-hidden bg-indigo-200 dark:bg-indigo-800">
          {author?.profileImage ? (
            <Image
              src={author.profileImage}
              alt={`${name}'s profile`}
              fill
              sizes="64px"
              className="object-cover"
              unoptimized
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-indigo-700 dark:text-indigo-200">
              {author?.name?.[0] ?? '?'}
            </div>
          )}
        </div>
        <div className="text-center">
          <div className="font-semibold text-gray-900 dark:text-white">{name}</div>
          <BannedUserBadge isBanned={author?.isBanned ?? false} className="mt-1" />
        </div>
        {author && (
          <Link
            href={`/users/${author.id}`}
            className="mt-2 text-indigo-600 hover:underline text-xs"
          >
            View Profile
          </Link>
        )}
      </div>
    )
  }

  if (!author) return <span className="text-gray-500 dark:text-gray-400">Anonymous</span>

  return (
    <span className="inline-flex items-center gap-2">
      <Link
        href={`/users/${author.id}`}
        className="text-blue-600 hover:underline dark:text-indigo-400"
      >
        {name}
      </Link>
      <BannedUserBadge
        isBanned={author.isBanned}
        label="BANNED"
        tooltip="This user has been banned"
      />
    </span>
  )
}
