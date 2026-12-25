'use client'

import { Gamepad2 } from 'lucide-react'
import Link from 'next/link'
import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { Autocomplete, Field, getFieldControlProps } from '@/components/ui'
import {
  type GameChoice,
  toGameOption,
  useGameOptions,
} from '@/features/games/client/hooks/useGameOptions'
import { ApprovalStatus } from '@orm'

interface Props {
  binding: FieldBinding<string>
  game: GameChoice | null
  onChange: (game: GameChoice | null) => void
}

export function GameField(props: Props) {
  const options = useGameOptions()
  const { game, binding } = props
  const field = {
    id: binding.field.name,
    error: binding.fieldState.error?.message,
    hint:
      game?.status === ApprovalStatus.PENDING ? (
        'This game is waiting for review.'
      ) : (
        <>
          Game missing?{' '}
          <Link href="/games/new/search/v2" className="font-medium text-accent hover:underline">
            Add a game
          </Link>
        </>
      ),
  }

  return (
    <Field {...field} label="Game">
      <Autocomplete
        {...getFieldControlProps({ ...field, isRequired: true })}
        aria-label="Game"
        ref={binding.field.ref}
        value={binding.field.value}
        selectedOption={game && toGameOption(game)}
        onChange={(_, option) => props.onChange(option?.game ?? null)}
        options={options}
        leftIcon={<Gamepad2 aria-hidden className="mx-1.5 size-5" />}
        placeholder="Choose a game"
        searchPlaceholder="Search games"
      />
    </Field>
  )
}
