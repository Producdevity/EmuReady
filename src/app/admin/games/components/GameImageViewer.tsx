'use client'

import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { ImageRenderer, SegmentedTabs } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type GameImageType } from '@/types/models'
import getImageUrl from '@/utils/getImageUrl'
import { getGameImages, type GameWithImages } from './game-images'

interface Props {
  game: GameWithImages
  initialImageType?: GameImageType
  /** Separates the moving tab highlight from other viewers on the page. */
  layoutId: string
  heightClassName: string
  onImageClick?: (imageType: GameImageType) => void
}

export function GameImageViewer(props: Props) {
  const [selectedType, setSelectedType] = useState(props.initialImageType)
  const [failedTypes, setFailedTypes] = useState<GameImageType[]>([])
  const onImageClick = props.onImageClick

  const images = getGameImages(props.game).filter((image) => !failedTypes.includes(image.type))
  const activeImage = images.find((image) => image.type === selectedType) ?? images[0]

  if (!activeImage) {
    return (
      <p
        className={cn(
          'flex items-center justify-center rounded-lg bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
          props.heightClassName,
        )}
      >
        No images available
      </p>
    )
  }

  const imageUrl = getImageUrl(activeImage.url, props.game.title)
  const picture = (
    <ImageRenderer
      src={imageUrl}
      alt={`${props.game.title} - ${activeImage.label}`}
      fill
      className="object-contain"
      onError={() => setFailedTypes((types) => [...types, activeImage.type])}
      unoptimized
    />
  )

  return (
    <div className="space-y-4">
      {images.length > 1 && (
        <SegmentedTabs
          tabs={images.map((image) => ({ id: image.type, label: image.label }))}
          activeTab={activeImage.type}
          onTabChange={(tabId) =>
            setSelectedType(images.find((image) => image.type === tabId)?.type)
          }
          layoutId={props.layoutId}
          size="sm"
        />
      )}

      <div
        className={cn(
          'relative overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800',
          props.heightClassName,
        )}
      >
        {onImageClick ? (
          <button
            type="button"
            onClick={() => onImageClick(activeImage.type)}
            aria-label={`Enlarge ${activeImage.label}`}
            className="absolute inset-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none focus-visible:ring-inset"
          >
            {picture}
          </button>
        ) : (
          picture
        )}
        <a
          href={imageUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open full size in a new tab"
          className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-lg bg-black/50 text-white transition-colors hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      </div>
    </div>
  )
}
