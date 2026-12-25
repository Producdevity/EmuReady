import Link from 'next/link'
import { EmulatorLogo } from '@/components/icons'
import { Button } from '@/components/ui'
import { type GameAnswer } from '@/features/reports/game-reports/shared/game-answer.schemas'
import { emulatorHref } from '@/utils/catalog-address'
import { formatCountLabel } from '@/utils/text'

interface Props {
  emulator: GameAnswer['emulator']
  answer: Pick<GameAnswer, 'device' | 'scope'>
  isShownOnly: boolean
  onToggle: () => void
}

export function BestEmulator(props: Props) {
  const { emulator, answer } = props
  const title = emulator.isBest ? 'Best emulator' : 'Most reported emulator'
  const isWider = emulator.scope !== answer.scope
  const place = emulator.scope === 'chip' ? answer.device?.chip : 'all devices'

  return (
    <section className="flex min-w-0 flex-col items-start">
      <h2 className="text-sm text-soft">{isWider && place ? `${title} on ${place}` : title}</h2>
      <Link
        href={emulatorHref(emulator)}
        className="mt-2 flex items-center gap-3 hover:text-accent"
      >
        <EmulatorLogo name={emulator.name} logo={emulator.logo} />
        <span className="min-w-0">
          <span className="block text-lg leading-6 font-semibold wrap-anywhere">
            {emulator.name}
          </span>
          <span className="block text-sm text-soft tabular-nums">
            {`${emulator.good.toLocaleString('en')} of ${formatCountLabel('report', emulator.total)} Great or better`}
          </span>
        </span>
      </Link>
      <p className="mt-auto pt-3">
        <Button variant="link" className="h-auto p-0" onClick={props.onToggle}>
          {props.isShownOnly ? 'Show all emulators' : `Show only ${emulator.name}`}
        </Button>
      </p>
    </section>
  )
}
