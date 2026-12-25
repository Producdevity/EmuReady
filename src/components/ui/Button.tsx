import { Slot, Slottable } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { type LucideIcon } from 'lucide-react'
import { type ComponentProps } from 'react'
import { LoadingIcon } from '@/components/icons/LoadingIcon'
import { cn } from '@/lib/utils'

const raised =
  'bg-card-face shadow-raised hover:shadow-floating active:bg-none active:bg-well active:shadow-sunken aria-pressed:bg-none aria-pressed:bg-well aria-pressed:text-accent aria-pressed:shadow-sunken'

export const buttonVariants = cva(
  "relative inline-flex shrink-0 touch-area cursor-pointer items-center justify-center font-semibold whitespace-nowrap transition-[box-shadow,scale,color,background-color] duration-200 active:scale-[.985] active:opacity-100 active:duration-50 disabled:scale-100 disabled:cursor-not-allowed disabled:bg-none disabled:bg-transparent disabled:text-soft disabled:shadow-[inset_0_0_0_1.5px_var(--line)] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        primary:
          'bg-fill text-on-fill shadow-fill hover:bg-fill-pressed active:bg-fill-pressed active:shadow-fill-pressed',
        secondary: raised,
        danger: cn(raised, 'text-danger'),
        /** Confirms in a dialog what cannot be undone. */
        destructive: 'bg-danger-fill text-white shadow-raised',
        ghost: 'hover:bg-accent-soft active:bg-accent-soft aria-pressed:text-accent',
        link: 'text-accent underline-offset-4 hover:underline',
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
