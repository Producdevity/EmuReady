'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import updateGameSchema from '@/app/admin/games/[id]/form-schemas/updateGameSchema'
import { SaveBar } from '@/components/admin'
import { AdultContentField } from '@/components/games/AdultContentField'
import {
  GAME_IMAGE_KEYS,
  GAME_IMAGE_LABELS,
  type GameImageKey,
} from '@/components/games/images/game-image'
import { GameImageField } from '@/components/games/images/GameImageField'
import { Autocomplete, Card, FormField, Input, SegmentedControl } from '@/components/ui'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { runWithToast } from '@/utils/runWithToast'
import type { z } from 'zod'

type FormInput = z.input<typeof updateGameSchema>
type FormOutput = z.output<typeof updateGameSchema>

const EDITED = { shouldDirty: true, shouldValidate: true } as const

interface Props {
  game: RouterOutput['games']['byId']
}

export function GameEditForm(props: Props) {
  const { game } = props
  const formId = useId()
  const utils = api.useUtils()
  const systems = api.systems.get.useQuery().data ?? []
  const updateGame = api.games.update.useMutation()
  const [shownImage, setShownImage] = useState<GameImageKey>('imageUrl')

  const { register, handleSubmit, formState, setValue, control, reset, getValues } = useForm<
    FormInput,
    unknown,
    FormOutput
  >({
    resolver: zodResolver(updateGameSchema),
    defaultValues: {
      title: game.title,
      systemId: game.systemId,
      imageUrl: game.imageUrl ?? '',
      boxartUrl: game.boxartUrl ?? '',
      bannerUrl: game.bannerUrl ?? '',
      isErotic: game.isErotic,
    },
    mode: 'onChange',
  })
  const { errors, dirtyFields } = formState
  const [systemId, title, imageUrl, boxartUrl, bannerUrl, isErotic] = useWatch({
    control,
    name: ['systemId', 'title', 'imageUrl', 'boxartUrl', 'bannerUrl', 'isErotic'] as const,
  })
  const images = { imageUrl, boxartUrl, bannerUrl }

  async function save(data: FormOutput) {
    const succeeded = await runWithToast(async () => {
      await updateGame.mutateAsync({ id: game.id, ...data })
      return 'Game saved'
    }, 'Failed to save the game')
    if (!succeeded) return
    reset(getValues())
    await Promise.all([
      utils.games.byId.invalidate({ id: game.id }),
      utils.games.get.invalidate(),
      utils.games.getPendingGames.invalidate(),
    ])
  }

  return (
    <>
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          void handleSubmit(save, (invalid) => {
            const faultyImage = GAME_IMAGE_KEYS.find((key) => invalid[key])
            if (faultyImage) setShownImage(faultyImage)
          })(event)
        }}
        className="space-y-4.5"
      >
        <Card className="space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <FormField label="Title" error={errors.title?.message} isRequired>
              {(field) => <Input {...field} {...register('title')} />}
            </FormField>
            <FormField label="System" error={errors.systemId?.message} isRequired>
              {(field) => (
                <Autocomplete
                  {...field}
                  aria-label="System"
                  value={systemId}
                  onChange={(value) => setValue('systemId', value ?? '', EDITED)}
                  options={systems}
                  placeholder="Choose a system"
                  searchPlaceholder="Search systems"
                />
              )}
            </FormField>
          </div>
          <AdultContentField
            checked={isErotic ?? false}
            onChange={(value) => setValue('isErotic', value, EDITED)}
          />
        </Card>
        <Card>
          <h2 className="mb-4 text-section">Images</h2>
          <SegmentedControl
            label="Image to edit"
            options={GAME_IMAGE_KEYS.map((key) => ({ value: key, label: GAME_IMAGE_LABELS[key] }))}
            value={shownImage}
            onChange={setShownImage}
            className="mb-5"
          />
          <GameImageField
            key={shownImage}
            name={GAME_IMAGE_LABELS[shownImage]}
            gameTitle={title}
            system={systems.find((system) => system.id === systemId)}
            isWide={shownImage === 'bannerUrl'}
            value={images[shownImage] ?? ''}
            onChange={(address) => setValue(shownImage, address, EDITED)}
            onUseForAll={() => {
              for (const key of GAME_IMAGE_KEYS) setValue(key, images[shownImage], EDITED)
            }}
            canUseAnyAddress
            canSearchIgdb
          />
        </Card>
      </form>
      <SaveBar
        formId={formId}
        changeCount={Object.keys(dirtyFields).length}
        isSaving={formState.isSubmitting}
        onCancel={() => reset()}
      />
    </>
  )
}
