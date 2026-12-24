import Image from 'next/image'
import { cn } from '@/lib/utils'

const sizes = {
  sm: 'size-8 rounded-tag p-1',
  md: 'size-10.5 rounded-[0.8125rem] p-1.5',
  lg: 'size-14 rounded-control p-2',
}

export type EmulatorLogoSize = keyof typeof sizes

interface Props {
  name: string
  logo: string | null | undefined
  size?: EmulatorLogoSize
  className?: string
}

/** The emulator's name belongs next to it, so the picture itself is not read out. */
export function EmulatorLogo(props: Props) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden bg-knob-face font-semibold text-soft shadow-low',
        sizes[props.size ?? 'md'],
        props.className,
      )}
    >
      {props.logo ? (
        <Image
          src={`/assets/emulators/${props.logo}`}
          alt=""
          width={48}
          height={48}
          className="size-full object-contain"
          unoptimized
        />
      ) : (
        props.name.slice(0, 1).toUpperCase()
      )}
    </span>
  )
}
