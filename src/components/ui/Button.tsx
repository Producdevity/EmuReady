import { Slot, Slottable } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { type LucideIcon } from 'lucide-react'
import { type ComponentProps } from 'react'
import { LoadingIcon } from '@/components/icons/LoadingIcon'
import { cn } from '@/lib/utils'
import { keySurfaceClassName, pressMotionClassName } from './key-surface'

const filledKey =
  'contrast-line shadow-fill transition-[box-shadow,scale,color] active:bg-none active:shadow-fill-pressed'

export const buttonVariants = cva(
  cn(
    pressMotionClassName,
    "relative inline-flex shrink-0 touch-area cursor-pointer items-center justify-center font-semibold whitespace-nowrap unavailable:scale-100 unavailable:cursor-not-allowed unavailable:bg-ink/5 unavailable:bg-none unavailable:text-soft unavailable:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  ),
  {
    variants: {
      variant: {
        primary: cn(filledKey, 'bg-fill-face text-on-fill active:bg-fill-pressed'),
        secondary: keySurfaceClassName,
        danger: cn(keySurfaceClassName, 'text-danger'),
        /** Confirms in a dialog what cannot be undone. */
        destructive: cn(filledKey, 'bg-danger-face text-white active:bg-danger-pressed'),
        ghost: 'contrast-line hover:bg-accent-soft active:bg-accent-soft aria-pressed:text-accent',
        link: 'text-accent underline-offset-4 hover:underline unavailable:bg-transparent',
      },
      size: {
        sm: "h-10 gap-1.5 rounded-lg px-3.5 text-[15px] [&_svg:not([class*='size-'])]:size-4",
        md: 'h-11.5 gap-2 rounded-control px-4.5 text-base',
        lg: 'h-13.5 gap-2.5 rounded-[1.25rem] px-6 text-base',
        icon: 'size-11.5 rounded-control',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
)

interface Props {
  isLoading?: boolean
  loadingText?: string
  isFullWidth?: boolean
  asChild?: boolean
  icon?: LucideIcon
}

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>

export type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants> & Props

export function Button(props: ButtonProps) {
  const {
    className,
    variant,
    size,
    type,
    asChild,
    isLoading,
    loadingText,
    isFullWidth,
    icon: Icon,
    children,
    disabled,
    ...rest
  } = props

  const buttonClassName = cn(
    buttonVariants({ variant, size }),
    isFullWidth && 'w-full',
    isLoading && 'unavailable:bg-well unavailable:shadow-sunken',
    'select-none print:hidden',
    className,
  )

  if (asChild) {
    return (
      <Slot data-slot="button" className={buttonClassName} {...rest}>
        {Icon ? <Icon aria-hidden /> : null}
        <Slottable>{children}</Slottable>
      </Slot>
    )
  }

  return (
    <button
      data-slot="button"
      className={buttonClassName}
      disabled={isLoading || disabled}
      type={type ?? 'button'}
      {...rest}
    >
      {isLoading && (
        <span className="absolute inset-0 grid place-items-center">
          <LoadingIcon />
          <span className="sr-only">{loadingText ?? 'Loading...'}</span>
        </span>
      )}
      <span
        aria-hidden={isLoading || undefined}
        className={cn('contents', isLoading && 'invisible')}
      >
        {Icon ? <Icon aria-hidden /> : null}
        <span className="contents">{children}</span>
      </span>
    </button>
  )
}
