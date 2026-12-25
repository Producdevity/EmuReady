import Link from 'next/link'
import { type ListedEmulator } from '@/app/emulators/emulator-ranking'
import { EmulatorLogo } from '@/components/icons'
import { Button } from '@/components/ui'

interface Props {
  label: string
  emulators: readonly ListedEmulator[]
}

export function UnratedEmulators(props: Props) {
  return (
    <div className="mt-3.5 flex flex-wrap items-center gap-2.5 pl-1 first:mt-0">
      <p className="text-soft">{props.label}</p>
      <ul aria-label={props.label} className="contents">
        {props.emulators.map((emulator) => (
          <li key={emulator.id}>
            <Button asChild variant="secondary" size="sm" className="gap-2 pl-1.5">
              <Link href={`/emulators/${emulator.address}`}>
                <EmulatorLogo
                  name={emulator.name}
                  logo={emulator.logo}
                  size="sm"
                  className="size-7 shadow-none"
                />
                {emulator.name}
              </Link>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
