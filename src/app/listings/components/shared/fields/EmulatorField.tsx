'use client'

import { Cpu } from 'lucide-react'
import { useEffect, useEffectEvent } from 'react'
import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { Autocomplete, Field, getFieldControlProps } from '@/components/ui'
import {
  type EmulatorChoice,
  useEmulatorOptions,
} from '@/features/emulators/client/hooks/useEmulatorOptions'
import { type GameChoice } from '@/features/games/client/hooks/useGameOptions'
import { api } from '@/lib/api'
import { env } from '@/lib/env'
import { toEmulatorOption } from '@/utils/options'

interface Props {
  binding: FieldBinding<string>
  game: GameChoice | null
  emulator: EmulatorChoice | null
  onChange: (emulator: EmulatorChoice | null) => void
}

/** Starts with the only emulator for the system of the game. */
export function EmulatorField(props: Props) {
  const { game, emulator, binding } = props
  const options = useEmulatorOptions(game?.system.id)
  const firstTwo = api.emulators.get.useQuery(
    { systemId: game?.system.id, limit: 2 },
    { enabled: game !== null && emulator === null },
  ).data?.emulators
  const onlyEmulator = game && firstTwo?.length === 1 ? firstTwo[0] : null

  const fillIn = useEffectEvent(() => {
    if (onlyEmulator && !emulator) props.onChange(onlyEmulator)
  })
  useEffect(() => {
    fillIn()
  }, [game?.id, onlyEmulator?.id])

  const field = {
    id: binding.field.name,
    error: binding.fieldState.error?.message,
    hint: (
      <span className="block max-sm:min-h-[2lh]">
        {game ? renderSource(game.system.name) : 'The list depends on the game.'}
      </span>
    ),
  }

  return (
    <Field {...field} label="Emulator">
      <Autocomplete
        {...getFieldControlProps({ ...field, isRequired: true })}
        aria-label="Emulator"
        ref={binding.field.ref}
        value={binding.field.value}
        selectedOption={emulator && toEmulatorOption(emulator)}
        onChange={(_, option) => props.onChange(option?.emulator ?? null)}
        options={game ? options : []}
        leftIcon={<Cpu aria-hidden className="mx-1.5 size-5" />}
        placeholder={game ? 'Choose an emulator' : 'Choose a game first'}
        searchPlaceholder="Search emulators"
        emptyMessage={
          <p>{game ? `No emulators found for ${game.system.name}.` : 'Choose a game first.'}</p>
        }
      />
    </Field>
  )
}

function renderSource(systemName: string) {
  return (
    <>
      {`Only emulators for ${systemName}. `}
      <a
        href={env.GITHUB_REQUEST_EMULATOR_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-accent hover:underline"
      >
        Request an emulator
      </a>
    </>
  )
}
