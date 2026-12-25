'use client'

import { Cpu } from 'lucide-react'
import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { EmulatorLogo } from '@/components/icons/EmulatorLogo'
import { Autocomplete, Field, getFieldControlProps } from '@/components/ui'
import {
  type EmulatorChoice,
  useEmulatorOptions,
} from '@/features/emulators/client/hooks/useEmulatorOptions'
import { type GameChoice } from '@/features/games/client/hooks/useGameOptions'
import { env } from '@/lib/env'

interface Props {
  binding: FieldBinding<string>
  game: GameChoice | null
  emulator: EmulatorChoice | null
  onChange: (emulator: EmulatorChoice | null) => void
}

export function EmulatorField(props: Props) {
  const { game, emulator, binding } = props
  const options = useEmulatorOptions(game?.system.id)
  const field = {
    id: binding.field.name,
    error: binding.fieldState.error?.message,
    hint: game ? (
      <>
        {`Only emulators for ${game.system.name}. `}
        <a
          href={env.GITHUB_REQUEST_EMULATOR_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-accent hover:underline"
        >
          Request an emulator
        </a>
      </>
    ) : (
      'The list depends on the game.'
    ),
  }

  return (
    <Field {...field} label="Emulator">
      <Autocomplete
        {...getFieldControlProps({ ...field, isRequired: true })}
        aria-label="Emulator"
        ref={binding.field.ref}
        value={binding.field.value}
        selectedOption={emulator && { id: emulator.id, name: emulator.name }}
        onChange={(_, option) => props.onChange(option?.emulator ?? null)}
        options={game ? options : []}
        leftIcon={
          emulator ? (
            <EmulatorLogo name={emulator.name} logo={emulator.logo} size="sm" className="-my-1" />
          ) : (
            <Cpu aria-hidden className="size-5" />
          )
        }
        placeholder="Choose an emulator"
        searchPlaceholder="Search emulators"
        emptyMessage={
          <p>{game ? `No emulators found for ${game.system.name}.` : 'Choose a game first.'}</p>
        }
      />
    </Field>
  )
}
