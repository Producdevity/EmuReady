import { useId } from 'react'
import { type FoundImage } from '@/components/games/images/game-image'
import { Cover } from '@/components/ui'

interface Props {
  images: FoundImage[]
  value: string | null
  onChange: (url: string) => void
}

export function CoverChoices(props: Props) {
  const titleId = useId()

  return (
    <section aria-labelledby={titleId}>
      <h3 id={titleId} className="mb-2 font-medium">
        Cover
      </h3>
      <ul className="-m-1.5 grid max-h-76 grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-3 overflow-y-auto p-1.5">
        {props.images.map((image) => (
          <li key={image.label}>
            <button
              type="button"
              aria-pressed={image.url === props.value}
              onClick={() => props.onChange(image.url)}
              className="group block w-full cursor-pointer rounded-md text-xs text-soft"
            >
              <Cover
                title={image.label}
                src={image.url}
                className="mb-1 rounded-md group-aria-pressed:outline-3 group-aria-pressed:outline-offset-2 group-aria-pressed:outline-accent"
              />
              {image.label}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
