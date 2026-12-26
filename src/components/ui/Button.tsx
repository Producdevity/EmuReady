import { Slot, Slottable } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { type LucideIcon } from 'lucide-react'
import { type ComponentProps } from 'react'
import { LoadingIcon } from '@/components/icons/LoadingIcon'
import { cn } from '@/lib/utils'
import { buttonSurfaceClassName, pressMotionClassName } from './key-surface'

const filledSurface = 'contrast-line active:shadow-filled-pressed'

export const buttonVariants = cva(
  cn(
    pressMotionClassName,
    "relative inline-flex shrink-0 touch-area cursor-pointer items-center justify-center font-semibold whitespace-nowrap large-text:max-w-full large-text:whitespace-normal unavailable:scale-100 unavailable:cursor-not-allowed unavailable:bg-ink/5 unavailable:bg-none unavailable:text-soft unavailable:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  ),
  {
    variants: {
      variant: {
        primary: cn(
          filledSurface,
          'bg-main-face text-on-fill shadow-main hover:shadow-main-hover active:bg-main-shade active:bg-none',
        ),
        secondary: buttonSurfaceClassName,
        danger: cn(buttonSurfaceClassName, 'text-danger'),
        /** Confirms in a dialog what cannot be undone. */
        destructive: cn(
          filledSurface,
          'bg-delete-face text-white shadow-delete hover:shadow-delete-hover active:bg-delete-shade active:bg-none',
        ),
        ghost: 'contrast-line hover:bg-accent-soft active:bg-accent-soft aria-pressed:text-accent',
        link: 'text-left text-accent underline-offset-4 hover:underline unavailable:bg-transparent',
      },
      size: {
        sm: "h-10 gap-1.5 rounded-button-sm px-3.5 text-[0.9375rem] large-text:h-auto large-text:min-h-10 [&_svg:not([class*='size-'])]:size-4",
        md: 'h-11.5 large-text:h-auto large-text:min-h-11.5 gap-2 rounded-button px-5 text-base',
        lg: 'h-13.5 large-text:h-auto large-text:min-h-13.5 gap-2.5 rounded-button-lg px-6 text-base',
        icon: 'size-11.5 rounded-button',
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
  /** Ignores presses and keeps the focus, for example while a press is saved. */
  isBusy?: boolean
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
    isBusy = isLoading,
    loadingText,
    isFullWidth,
    icon: Icon,
    children,
    onClick,
    'aria-disabled': ariaDisabled,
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
      <Slot
        data-slot="button"
        className={buttonClassName}
        onClick={onClick}
        aria-disabled={ariaDisabled}
        {...rest}
      >
        {Icon ? <Icon aria-hidden /> : null}
        <Slottable>{children}</Slottable>
      </Slot>
    )
  }

  return (
    <button
      data-slot="button"
      className={buttonClassName}
      type={type ?? 'button'}
      aria-disabled={isBusy || ariaDisabled}
      onClick={isBusy ? (event) => event.preventDefault() : onClick}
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
