import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/Tooltip'
import { cn } from '@/lib/utils'
import { EmulatorLogo, type EmulatorLogoSize } from './EmulatorLogo'

const textSizes: Record<EmulatorLogoSize, string> = {
  sm: 'text-xs font-medium',
  md: 'text-sm font-medium',
  lg: 'text-base font-medium',
}

interface Props {
  logo: string | null | undefined
  name: string
  className?: string
  textClassName?: string
  size?: EmulatorLogoSize
  fontSize?: EmulatorLogoSize
  showLogo?: boolean
}

export function EmulatorIcon(props: Props) {
  if (!props.showLogo || !props.logo) {
    return (
      <span className={cn(textSizes[props.fontSize ?? 'md'], props.textClassName)}>
        {props.name}
      </span>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-block">
          <EmulatorLogo
            name={props.name}
            logo={props.logo}
            size={props.size}
            className={props.className}
          />
          <span className="sr-only">{`${props.name} emulator logo`}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">{props.name}</TooltipContent>
    </Tooltip>
  )
}
