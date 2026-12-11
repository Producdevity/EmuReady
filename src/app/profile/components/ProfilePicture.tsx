'use client'

import { useClerk } from '@clerk/nextjs'
import { Pencil } from 'lucide-react'
import Image from 'next/image'

interface Props {
  imageUrl: string
}

export function ProfilePicture(props: Props) {
  const { openUserProfile } = useClerk()

  return (
    <button
      type="button"
      onClick={() => openUserProfile()}
      aria-label="Change profile picture"
      className="group relative block size-24 rounded-full focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none lg:size-32"
    >
      <span className="relative block size-full overflow-hidden rounded-full bg-white/20">
        <Image
          src={props.imageUrl}
          alt=""
          fill
          sizes="128px"
          className="object-cover"
          unoptimized
        />
      </span>
      <span className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full bg-white text-blue-700 shadow-lg transition-colors group-hover:bg-blue-100">
        <Pencil className="size-4" aria-hidden="true" />
      </span>
    </button>
  )
}
