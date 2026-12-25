import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { ImageRenderer, SegmentedControl } from '@/components/ui'
import { type GameImageType } from '@/types/models'
import getImageUrl from '@/utils/getImageUrl'
import { getGameImages, type GameWithImages } from './game-images'

interface Props {
  game: GameWithImages
}

export function GameImageViewer(props: Props) {
  const [selectedType, setSelectedType] = useState<GameImageType>('boxart')
  const [failedTypes, setFailedTypes] = useState<GameImageType[]>([])

  const images = getGameImages(props.game).filter((image) => !failedTypes.includes(image.type))
  const activeImage = images.find((image) => image.type === selectedType) ?? images[0]

  if (!activeImage) {
    return (
      <p className="grid h-40 place-items-center rounded-xl bg-well text-soft shadow-sunken">
        This game has no images
      </p>
    )
  }

  const imageUrl = getImageUrl(activeImage.url, props.game.title)

  return (
    <div>
      {images.length > 1 && (
        <SegmentedControl
          label="Image"
          options={images.map((image) => ({ value: image.type, label: image.label }))}
          value={activeImage.type}
          onChange={setSelectedType}
          className="mb-4"
        />
      )}
      <a
        href={imageUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${activeImage.label.toLowerCase()} in a new tab`}
        className="relative block h-64 overflow-hidden rounded-xl bg-well shadow-sunken"
      >
        <ImageRenderer
          src={imageUrl}
          alt={`${props.game.title}, ${activeImage.label.toLowerCase()}`}
          fill
          className="object-contain p-3"
          onError={() => setFailedTypes((types) => [...types, activeImage.type])}
          unoptimized
        />
        <ExternalLink aria-hidden className="absolute right-3 bottom-3 size-5 text-soft" />
      </a>
    </div>
  )
}
