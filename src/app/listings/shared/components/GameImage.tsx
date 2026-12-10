'use client'

import { Gamepad2 } from 'lucide-react'
import { useState } from 'react'
import { ImageRenderer } from '@/components/ui'
import { cn } from '@/lib/utils'
import getImageUrl from '@/utils/getImageUrl'

interface Props {
  game: {
    id: string
    title: string
    imageUrl?: string | null
    boxartUrl?: string | null
    bannerUrl?: string | null
  }
  className?: string
  prioritizeBanner?: boolean
  sizes?: string
  preload?: boolean
  aspectRatio?: 'square' | 'video' | 'poster' | 'auto'
  showFallback?: boolean
}

export function GameImage(props: Props) {
  const [imageError, setImageError] = useState(false)
  const displayImageUrl = props.prioritizeBanner
    ? (props.game.bannerUrl ?? props.game.boxartUrl ?? props.game.imageUrl)
    : (props.game.boxartUrl ?? props.game.bannerUrl ?? props.game.imageUrl)
  const imageUrl = getImageUrl(displayImageUrl ?? null, props.game.title)

  // Determine aspect ratio class based on prop
  const aspectRatioClass = {
    square: 'aspect-square',
    video: 'aspect-video',
    poster: 'aspect-[3/4]',
    auto: '',
  }[props.aspectRatio ?? 'auto']

  // If no image is available and we're not showing fallback, return null
  if (!displayImageUrl && !props.showFallback) return null

  // If there's an error or no image, show fallback
  if (imageError || !displayImageUrl) {
    return (
      <div
        className={cn(
          'relative flex w-full min-w-0 max-w-full items-center justify-center overflow-hidden bg-gradient-to-br from-indigo-100 to-purple-100 dark:from-indigo-900 dark:to-purple-900',
          aspectRatioClass,
          props.className,
        )}
      >
        <div className="text-center p-4">
          <Gamepad2
            aria-hidden
            className="mx-auto mb-2 h-10 w-10 text-indigo-500 dark:text-indigo-300"
          />
          <div className="text-sm font-medium text-gray-600 dark:text-gray-300 line-clamp-2">
            {props.game.title}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'relative w-full min-w-0 max-w-full overflow-hidden',
        aspectRatioClass,
        props.className,
      )}
    >
      <ImageRenderer
        src={imageUrl}
        alt={props.game.title}
        fill
        className="object-cover"
        sizes={props.sizes ?? '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'}
        preload={props.preload}
        onError={() => setImageError(true)}
        unoptimized={false}
      />
    </div>
  )
}
