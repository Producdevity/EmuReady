import { ChevronDown } from 'lucide-react'
import { Button, type ButtonProps } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

interface Props extends Omit<ButtonProps, 'children'> {
  label: string
  /** The current choice. */
  text: string
}

export function FilterButton(props: Props) {
  const { label, text, className, ...rest } = props

  return (
    <Button
      variant="secondary"
      aria-label={label}
      className={cn('max-w-full min-w-0 justify-start', className)}
      {...rest}
    >
      <span className="font-normal text-soft">{label}</span>
      <span className="min-w-0 flex-1 truncate text-left">{text}</span>
      <ChevronDown aria-hidden className="size-4.5" />
    </Button>
  )
}
