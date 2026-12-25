'use client'

import { Gamepad2 } from 'lucide-react'
import Link from 'next/link'
import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { Autocomplete, Cover, Field, getFieldControlProps } from '@/components/ui'
import {
  type GameChoice,
  toGameOption,
  useGameOptions,
} from '@/features/games/client/hooks/useGameOptions'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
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
        'This game waits for review.'
      ) : (
        <>
          Not in the list?{' '}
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
        leftIcon={
          game ? (
            <Cover title={game.title} src={getGameImageUrl(game)} size="sm" className="-my-1 w-7" />
          ) : (
            <Gamepad2 aria-hidden className="size-5" />
          )
        }
        placeholder="Choose a game"
        searchPlaceholder="Search games"
      />
    </Field>
  )
}
