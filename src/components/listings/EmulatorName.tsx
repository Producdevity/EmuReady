import { type ReactNode } from 'react'
import { EmulatorLogo } from '@/components/icons'
import { breakAfterSlash } from '@/utils/text'

interface Props {
  emulator: { name: string; logo: string | null }
  /** Stands instead of the plain name. */
  children?: ReactNode
}

/** An emulator in a row of a table. A narrow cell, marked `@container/emulator`, has only the name. */
export function EmulatorName(props: Props) {
  const { name, logo } = props.emulator

  return (
    <span className="flex min-w-0 items-center gap-2">
      <EmulatorLogo name={name} logo={logo} size="sm" className="@max-[8.125rem]/emulator:hidden" />
      {props.children ?? <span className="min-w-0 wrap-break-word">{breakAfterSlash(name)}</span>}
    </span>
  )
}
