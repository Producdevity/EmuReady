import { EmptyState, ImageRenderer, LoadError, Skeleton } from '@/components/ui'
import getImageUrl from '@/utils/getImageUrl'
import { type FoundImage } from './game-image'

interface Props {
  images: FoundImage[] | undefined
  /** What the search failed with. */
  error: unknown
  onRetry: () => void
  selectedUrl: string
  onPick: (url: string) => void
}

export function ImageResults(props: Props) {
  if (props.error) {
    return (
      <LoadError
        title="The images could not be loaded"
        error={props.error}
        onRetry={props.onRetry}
      />
    )
  }

  if (!props.images) {
    return (
      <div aria-busy className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <output className="sr-only">Loading images</output>
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="aspect-square rounded-cover" />
        ))}
      </div>
    )
  }

  if (props.images.length === 0) return <EmptyState title="No images found" />

  return (
    <ul className="grid grid-cols-2 gap-3 p-1 sm:grid-cols-4">
      {props.images.map((image) => (
        <li key={image.url}>
          <button
            type="button"
            aria-pressed={image.url === props.selectedUrl}
            onClick={() => props.onPick(image.url)}
            className="block w-full cursor-pointer rounded-cover text-left aria-pressed:outline-3 aria-pressed:outline-offset-2 aria-pressed:outline-accent"
          >
            <ImageRenderer
              src={getImageUrl(image.url)}
              alt=""
              width={220}
              height={220}
              className="aspect-square w-full rounded-cover bg-well object-contain"
            />
            <span className="mt-1.5 line-clamp-2 block text-sm">{image.label}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
