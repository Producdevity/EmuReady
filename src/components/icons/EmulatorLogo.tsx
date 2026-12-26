import Image from 'next/image'
import { cn } from '@/lib/utils'

const sizes = {
  sm: 'size-8 rounded-tag',
  md: 'size-10.5 rounded-[0.8125rem]',
  lg: 'size-14 rounded-control',
}

type EmulatorLogoSize = keyof typeof sizes

interface Props {
  name: string
  logo: string | null | undefined
  size?: EmulatorLogoSize
  className?: string
}

/** The emulator's name belongs next to it, so the picture itself is not read out. The shadow
 *  keeps white and black logos visible on every color. */
export function EmulatorLogo(props: Props) {
  const className = cn('shrink-0', sizes[props.size ?? 'md'], props.className)

  if (!props.logo) {
    return (
      <span
        aria-hidden
        className={cn('grid place-items-center bg-knob-face font-semibold text-soft', className)}
      >
        {props.name.slice(0, 1).toUpperCase()}
      </span>
    )
  }
  return (
    <Image
      src={`/assets/emulators/${props.logo}`}
      alt=""
      width={56}
      height={56}
      className={cn(
        'object-contain drop-shadow-[0_0.5px_1px_rgb(15_23_42/0.45)] dark:drop-shadow-[0_0_1px_rgb(255_255_255/0.55)]',
        className,
      )}
      unoptimized
    />
  )
}
