'use client'

import { AlertCircle, Gamepad2 } from 'lucide-react'
import { type Ref } from 'react'
import { EmulatorIcon, GitHubIcon } from '@/components/icons'
import { Autocomplete } from '@/components/ui'
import {
  type EmulatorChoice,
  useEmulatorOptions,
} from '@/features/emulators/client/hooks/useEmulatorOptions'
import { type GameChoice } from '@/features/games/client/hooks/useGameOptions'
import { env } from '@/lib/env'
import { getSelectorFieldProps, SelectorField } from './SelectorField'

interface Props {
  game: GameChoice | null
  emulator: EmulatorChoice | null
  onChange: (emulator: EmulatorChoice | null) => void
  errorMessage?: string
  ref?: Ref<HTMLButtonElement>
}

export function EmulatorSelector({ ref, ...props }: Props) {
  const options = useEmulatorOptions(props.game?.system.id)
  const field = { id: 'report-emulator', label: 'Emulator', errorMessage: props.errorMessage }

  if (!props.game) {
    return (
      <SelectorField {...field} selected={null}>
        <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800 flex items-center text-sm text-yellow-700 dark:text-yellow-300">
          <AlertCircle className="w-4 h-4 mr-2 shrink-0" />
          <span>Please select a game first to see compatible emulators</span>
        </div>
      </SelectorField>
    )
  }

  return (
    <SelectorField
      {...field}
      selected={
        props.emulator && {
          leftContent: (
            <EmulatorIcon
              logo={props.emulator.logo}
              name={props.emulator.name}
              size="md"
              showLogo
            />
          ),
          title: props.emulator.name,
          subtitle:
            props.emulator.systems.length > 0 &&
            `Supports ${props.emulator.systems.map((system) => system.name).join(', ')}`,
          onClear: () => props.onChange(null),
        }
      }
    >
      <Autocomplete
        {...getSelectorFieldProps(field)}
        value={null}
        onChange={(_, option) => props.onChange(option?.emulator ?? null)}
        options={options}
        ref={ref}
        leftIcon={<Gamepad2 className="w-5 h-5" />}
        placeholder={`Search for emulators that support ${props.game.system.name}...`}
        searchPlaceholder="Search for an emulator..."
        emptyMessage={<NoEmulators systemName={props.game.system.name} />}
      />
    </SelectorField>
  )
}

function NoEmulators(props: { systemName: string }) {
  return (
    <p>
      No emulators found for <strong>{props.systemName}</strong>. Try a different search, or{' '}
      <a
        href={env.GITHUB_REQUEST_EMULATOR_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="underline text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors"
      >
        <GitHubIcon className="inline w-4 h-4 mr-1" />
        request an emulator
      </a>
      .
    </p>
  )
}
