import { WIDE_QUERY } from '@/data/breakpoints'
import { cn } from '@/lib/utils'
import { ImageRenderer } from './ImageRenderer'

const sizes = {
  sm: { frame: 'w-11 rounded-tag', width: 44, sizes: '44px' },
  md: { frame: 'w-19 rounded-md', width: 76, sizes: '76px' },
  page: {
    frame: 'w-19 rounded-md desk:w-36 desk:rounded-cover',
    width: 144,
    sizes: `${WIDE_QUERY} 144px, 76px`,
  },
  lg: {
    frame: 'w-full rounded-cover',
    width: 300,
    sizes: `${WIDE_QUERY} 190px, (min-width: 40rem) 20vw, 45vw`,
  },
}

interface Props {
  title: string
  src: string | null | undefined
  size?: keyof typeof sizes
  preload?: boolean
  className?: string
}

/** The cover of a game. Its title belongs next to it, so the picture itself is not read out. */
export function Cover(props: Props) {
  const size = props.size ?? 'lg'
  const { frame, width, sizes: imageSizes } = sizes[size]

  return (
    <span
      className={cn(
        'relative block aspect-3/4 shrink-0 overflow-hidden bg-card-face shadow-raised after:absolute after:inset-0 after:rounded-[inherit] after:shadow-[inset_1px_1px_1px_rgb(255_255_255/0.34),inset_-1px_-1px_1px_rgb(0_0_0/0.14)]',
        frame,
        props.className,
      )}
    >
      {props.src ? (
        <ImageRenderer
          src={props.src}
          alt=""
          width={width}
          height={(width * 4) / 3}
          sizes={imageSizes}
          preload={props.preload}
          className="size-full object-cover"
        />
      ) : (
        <span
          aria-hidden
          className="grid size-full place-items-center overflow-hidden p-1 text-center text-[0.8125rem] leading-tight desk:text-[0.9375rem] font-semibold text-soft"
        >
          {size === 'lg' || size === 'page' ? props.title : props.title.slice(0, 1)}
        </span>
      )}
    </span>
  )
}
