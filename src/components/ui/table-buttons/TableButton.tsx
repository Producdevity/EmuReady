import { type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { type MouseEvent } from 'react'
import { isString } from 'remeda'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type XOR } from '@/types/utils'

const colorClassMap = {
  blue: {
    base: 'bg-gradient-to-br from-blue-500/8 to-indigo-500/8 dark:from-blue-400/15 dark:to-indigo-400/15 border border-blue-200/40 dark:border-blue-500/30 hover:border-blue-300/60 dark:hover:border-blue-400/50 hover:shadow-xl hover:shadow-blue-500/25 dark:hover:shadow-blue-400/20 backdrop-blur-sm hover:bg-gradient-to-br hover:from-blue-500/15 hover:to-indigo-500/15',
    icon: 'text-blue-600 dark:text-blue-400 group-hover:text-blue-700 dark:group-hover:text-blue-300 drop-shadow-sm',
    glow: 'group-hover:bg-blue-500/10 dark:group-hover:bg-blue-400/15',
  },
  clear: {
    base: 'bg-transparent border border-gray-200/40 dark:border-gray-500/30 hover:border-gray-300/60 dark:hover:border-gray-400/50 hover:shadow-xl hover:shadow-gray-500/25 dark:hover:shadow-gray-400/20 backdrop-blur-sm hover:bg-gradient-to-br hover:from-gray-500/15 hover:to-slate-500/15 w-10 h-10',
    icon: 'text-gray-600 dark:text-gray-400 group-hover:text-gray-700 dark:group-hover:text-gray-300 drop-shadow-sm',
    glow: 'group-hover:bg-gray-500/10 dark:group-hover:bg-gray-400/15',
  },
  gray: {
    base: 'bg-gradient-to-br from-gray-500/8 to-slate-500/8 dark:from-gray-400/15 dark:to-slate-400/15 border border-gray-200/40 dark:border-gray-500/30 hover:border-gray-300/60 dark:hover:border-gray-400/50 hover:shadow-xl hover:shadow-gray-500/25 dark:hover:shadow-gray-400/20 backdrop-blur-sm hover:bg-gradient-to-br hover:from-gray-500/15 hover:to-slate-500/15',
    icon: 'text-gray-600 dark:text-gray-400 group-hover:text-gray-700 dark:group-hover:text-gray-300 drop-shadow-sm',
    glow: 'group-hover:bg-gray-500/10 dark:group-hover:bg-gray-400/15',
  },
  green: {
    base: 'bg-gradient-to-br from-green-500/8 to-emerald-500/8 dark:from-green-400/15 dark:to-emerald-400/15 border border-green-200/40 dark:border-green-500/30 hover:border-green-300/60 dark:hover:border-green-400/50 hover:shadow-xl hover:shadow-green-500/25 dark:hover:shadow-green-400/20 backdrop-blur-sm hover:bg-gradient-to-br hover:from-green-500/15 hover:to-emerald-500/15',
    icon: 'text-green-600 dark:text-green-400 group-hover:text-green-700 dark:group-hover:text-green-300 drop-shadow-sm',
    glow: 'group-hover:bg-green-500/10 dark:group-hover:bg-green-400/15',
  },
  purple: {
    base: 'bg-gradient-to-br from-purple-500/8 to-violet-500/8 dark:from-purple-400/15 dark:to-violet-400/15 border border-purple-200/40 dark:border-purple-500/30 hover:border-purple-300/60 dark:hover:border-purple-400/50 hover:shadow-xl hover:shadow-purple-500/25 dark:hover:shadow-purple-400/20 backdrop-blur-sm hover:bg-gradient-to-br hover:from-purple-500/15 hover:to-violet-500/15',
    icon: 'text-purple-600 dark:text-purple-400 group-hover:text-purple-700 dark:group-hover:text-purple-300 drop-shadow-sm',
    glow: 'group-hover:bg-purple-500/10 dark:group-hover:bg-purple-400/15',
  },
  red: {
    base: 'bg-gradient-to-br from-red-500/8 to-rose-500/8 dark:from-red-400/15 dark:to-rose-400/15 border border-red-200/40 dark:border-red-500/30 hover:border-red-300/60 dark:hover:border-red-400/50 hover:shadow-xl hover:shadow-red-500/25 dark:hover:shadow-red-400/20 backdrop-blur-sm hover:bg-gradient-to-br hover:from-red-500/15 hover:to-rose-500/15',
    icon: 'text-red-600 dark:text-red-400 group-hover:text-red-700 dark:group-hover:text-red-300 drop-shadow-sm',
    glow: 'group-hover:bg-red-500/10 dark:group-hover:bg-red-400/15',
  },
  yellow: {
    base: 'bg-gradient-to-br from-yellow-500/8 to-amber-500/8 dark:from-yellow-400/15 dark:to-amber-400/15 border border-yellow-200/40 dark:border-yellow-500/30 hover:border-yellow-300/60 dark:hover:border-yellow-400/50 hover:shadow-xl hover:shadow-yellow-500/25 dark:hover:shadow-yellow-400/20 backdrop-blur-sm hover:bg-gradient-to-br hover:from-yellow-500/15 hover:to-amber-500/15',
    icon: 'text-yellow-600 dark:text-yellow-400 group-hover:text-yellow-700 dark:group-hover:text-yellow-300 drop-shadow-sm',
    glow: 'group-hover:bg-yellow-500/10 dark:group-hover:bg-yellow-400/15',
  },
  orange: {
    base: 'bg-gradient-to-br from-orange-500/8 to-red-500/8 dark:from-orange-400/15 dark:to-red-400/15 border border-orange-200/40 dark:border-orange-500/30 hover:border-orange-300/60 dark:hover:border-orange-400/50 hover:shadow-xl hover:shadow-orange-500/25 dark:hover:shadow-orange-400/20 backdrop-blur-sm hover:bg-gradient-to-br hover:from-orange-500/15 hover:to-red-500/15',
    icon: 'text-orange-600 dark:text-orange-400 group-hover:text-orange-700 dark:group-hover:text-orange-300 drop-shadow-sm',
    glow: 'group-hover:bg-orange-500/10 dark:group-hover:bg-orange-400/15',
  },
  indigo: {
    base: 'bg-gradient-to-br from-indigo-500/8 to-purple-500/8 dark:from-indigo-400/15 dark:to-purple-400/15 border border-indigo-200/40 dark:border-indigo-500/30 hover:border-indigo-300/60 dark:hover:border-indigo-400/50 hover:shadow-xl hover:shadow-indigo-500/25 dark:hover:shadow-indigo-400/20 backdrop-blur-sm hover:bg-gradient-to-br hover:from-indigo-500/15 hover:to-purple-500/15',
    icon: 'text-indigo-600 dark:text-indigo-400 group-hover:text-indigo-700 dark:group-hover:text-indigo-300 drop-shadow-sm',
    glow: 'group-hover:bg-indigo-500/10 dark:group-hover:bg-indigo-400/15',
  },
}

interface CommonProps {
  title: string
  icon: LucideIcon
  color: keyof typeof colorClassMap
  isLoading?: boolean
  disabled?: boolean
}

interface LinkBehavior {
  href: string
  onClick?: never
}

interface ClickBehavior {
  onClick: (ev: MouseEvent<HTMLButtonElement>) => void
  href?: never
}

type Props = XOR<LinkBehavior, ClickBehavior> & CommonProps

export type TableButtonWrapperProps =
  | {
      onClick: (ev: MouseEvent<HTMLButtonElement>) => void
      href?: never
      title: string
      isLoading?: boolean
      disabled?: boolean
    }
  | {
      href: string
      onClick?: never
      title: string
      isLoading?: boolean
      disabled?: boolean
    }

export function TableButton(props: Props) {
  const colorClass = colorClassMap[props.color]

  const buttonClasses = cn(
    'group relative inline-flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-300 hover:scale-110 hover:-translate-y-0.5 active:scale-95 active:translate-y-0',
    colorClass.base,
    {
      'opacity-50 cursor-not-allowed hover:scale-100 hover:translate-y-0': props.disabled,
      'cursor-wait': props.isLoading,
    },
  )

  const content = (
    <>
      <props.icon
        className={cn('w-4 h-4 transition-all duration-300 relative z-10', colorClass.icon)}
      />
      <div
        className={cn(
          'absolute inset-0 rounded-xl transition-all duration-300 opacity-0',
          colorClass.glow,
        )}
      />
      <div className="absolute inset-0 rounded-xl bg-white/5 dark:bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
    </>
  )

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {'href' in props && isString(props.href) ? (
          <Link
            href={props.href}
            aria-label={props.title}
            aria-disabled={props.disabled || undefined}
            className={buttonClasses}
            title={props.title}
          >
            {content}
          </Link>
        ) : (
          <button
            type="button"
            aria-label={props.title}
            className={buttonClasses}
            disabled={props.disabled || props.isLoading}
            title={props.title}
            onClick={props.onClick}
          >
            {content}
          </button>
        )}
      </TooltipTrigger>
      <TooltipContent side="top">{props.title}</TooltipContent>
    </Tooltip>
  )
}
