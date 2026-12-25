import { LoadingIcon } from '@/components/icons'
import { cn } from '@/lib/utils'

const sizeClasses = {
  xs: 'size-3',
  sm: 'size-5',
  md: 'size-8 border-3',
  lg: 'size-12 border-4',
}

interface Props {
  size?: keyof typeof sizeClasses
  text?: string
}

export function LoadingSpinner(props: Props) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 p-4">
      <LoadingIcon className={cn('text-accent', sizeClasses[props.size ?? 'md'])} />
      <p className={cn('text-soft', !props.text && 'sr-only')}>{props.text ?? 'Loading'}</p>
    </div>
  )
}
