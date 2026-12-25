'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import updateGameSchema from '@/app/admin/games/[id]/form-schemas/updateGameSchema'
import { GAME_IMAGE_KEYS, GAME_IMAGE_LABELS } from '@/components/games/images/game-image'
import { GameImageField } from '@/components/games/images/GameImageField'
import { Autocomplete, Button, Checkbox, Input } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import type { z } from 'zod'

type Game = NonNullable<RouterOutput['games']['byId']>

type UpdateGameFormInput = z.input<typeof updateGameSchema>
type UpdateGameInput = z.output<typeof updateGameSchema>

interface Props {
  game: Game
}

export function GameEditForm(props: Props) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const utils = api.useUtils()

  const systemsQuery = api.systems.get.useQuery()

  const updateGame = api.games.update.useMutation({
    onSuccess: async () => {
      toast.success('Game updated successfully')
      utils.games.getPendingGames.invalidate().catch(console.error)
      try {
        await utils.games.byId.invalidate({ id: props.game.id })
      } catch (error) {
        console.error('Error invalidating game cache:', error)
        router.refresh()
      } finally {
        setIsSubmitting(false)
      }
    },
    onError: (error) => {
      toast.error(`Failed to update game: ${getErrorMessage(error)}`)
      console.error('Error updating game:', error)
      setIsSubmitting(false)
    },
  })

  const { register, handleSubmit, formState, setValue, control } = useForm<
    UpdateGameFormInput,
    unknown,
    UpdateGameInput
  >({
    resolver: zodResolver(updateGameSchema),
    defaultValues: {
      title: props.game.title,
      systemId: props.game.systemId,
      imageUrl: props.game.imageUrl || '',
      boxartUrl: props.game.boxartUrl || '',
      bannerUrl: props.game.bannerUrl || '',
      isErotic: props.game.isErotic ?? false,
    },
    mode: 'onChange',
  })

  const [systemId, gameTitle, imageUrl, boxartUrl, bannerUrl] = useWatch({
    control,
    name: ['systemId', 'title', 'imageUrl', 'boxartUrl', 'bannerUrl'] as const,
  })
  const images = { imageUrl, boxartUrl, bannerUrl }
  const selectedSystem = systemsQuery.data?.find((system) => system.id === systemId)

  const onSubmit = (data: UpdateGameInput) => {
    setIsSubmitting(true)
    updateGame.mutate({ id: props.game.id, ...data })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div>
        <label htmlFor="title" className="mb-2 block font-medium">
          Title
        </label>
        <Input id="title" {...register('title')} placeholder="Enter game title" />
        {formState.errors.title && (
          <p className="mt-1 text-sm text-danger">{formState.errors.title.message}</p>
        )}
      </div>

      <div>
        <label htmlFor="systemId" className="mb-2 block font-medium">
          System
        </label>
        <Autocomplete
          id="systemId"
          aria-label="System"
          value={systemId}
          onChange={(value) => setValue('systemId', value ?? '')}
          options={systemsQuery.data ?? []}
          placeholder="Select a system"
          searchPlaceholder="Search systems..."
        />
        {formState.errors.systemId && (
          <p className="mt-1 text-sm text-danger">{formState.errors.systemId.message}</p>
        )}
      </div>

      {GAME_IMAGE_KEYS.map((key) => (
        <GameImageField
          key={key}
          name={GAME_IMAGE_LABELS[key]}
          gameTitle={gameTitle}
          system={selectedSystem}
          isWide={key === 'bannerUrl'}
          value={images[key] ?? ''}
          onChange={(address) => setValue(key, address, { shouldValidate: true })}
          canUseAnyAddress
          canSearchIgdb
        />
      ))}

      <div className="flex items-center gap-2">
        <Checkbox label="Erotic 18+" {...register('isErotic')} />
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.push('/admin/games')}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} disabled={isSubmitting}>
          Save Changes
        </Button>
      </div>
    </form>
  )
}
