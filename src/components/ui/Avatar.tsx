import Image from 'next/image'
import { cn } from '@/lib/utils'

const sizes = {
  sm: { frame: 'size-8 text-sm', width: 32 },
  md: { frame: 'size-10.5 text-base', width: 42 },
  lg: { frame: 'size-21 text-[2rem]', width: 84 },
}

interface Props {
  name: string | null | undefined
  src?: string | null
  size?: keyof typeof sizes
  className?: string
}

/** The person's name belongs next to it, so the picture itself is not read out. */
export function Avatar(props: Props) {
  const { frame, width } = sizes[props.size ?? 'md']

  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden select-none rounded-full bg-well font-semibold text-soft shadow-sunken',
        frame,
        props.className,
      )}
    >
      {props.src ? (
        <Image
          src={props.src}
          alt=""
          width={width}
          height={width}
          className="size-full object-cover"
          unoptimized
        />
      ) : (
        (props.name?.[0]?.toUpperCase() ?? '?')
      )}
    </span>
  )
}
