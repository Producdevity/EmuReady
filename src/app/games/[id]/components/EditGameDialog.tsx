'use client'

import { useRouter } from 'next/navigation'
import { type SubmitEvent, useId, useRef, useState } from 'react'
import { AdultContentField } from '@/components/games/AdultContentField'
import {
  GAME_IMAGE_KEYS,
  GAME_IMAGE_LABELS,
  type GameImageKey,
  type GameImages,
  getImageAddressError,
} from '@/components/games/images/game-image'
import { GameImageField } from '@/components/games/images/GameImageField'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  LockableFieldset,
  SegmentedControl,
} from '@/components/ui'
import { useRefreshReportLists } from '@/hooks/useRefreshReportLists'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import { canUseAnyGameImageUrl } from '@/utils/game-image-access'
import getErrorMessage from '@/utils/getErrorMessage'
import { hasPermission, PERMISSIONS, roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { type Game, type Viewer } from './game'

interface Props {
  game: Game
  viewer: Viewer
  onClose: () => void
}

export function EditGameDialog(props: Props) {
  const { game, viewer, onClose } = props
  const formId = useId()
  const router = useRouter()
  const utils = api.useUtils()
  const refreshLists = useRefreshReportLists()
  const [title, setTitle] = useState(game.title)
  const [images, setImages] = useState<GameImages>({
    imageUrl: game.imageUrl ?? '',
    boxartUrl: game.boxartUrl ?? '',
    bannerUrl: game.bannerUrl ?? '',
  })
  const [isErotic, setIsErotic] = useState(game.isErotic)
  const [activeImage, setActiveImage] = useState<GameImageKey>('imageUrl')
  const titleRef = useRef<HTMLInputElement>(null)
  const [titleError, setTitleError] = useState<string>()

  const isStaff = hasPermission(viewer.permissions, PERMISSIONS.EDIT_GAMES)
  const canUseAnyAddress = canUseAnyGameImageUrl(viewer)
  const updateGame = api.games.update.useMutation({ onSuccess: handleSaved })
  const updateOwnPendingGame = api.games.updateOwnPendingGame.useMutation({
    onSuccess: handleSaved,
  })
  const mutation = isStaff ? updateGame : updateOwnPendingGame

  async function handleSaved(saved: RouterOutput['games']['update']) {
    utils.games.byId.setData(
      { id: game.id },
      (current) =>
        current && {
          ...current,
          title: saved.title,
          imageUrl: saved.imageUrl,
          boxartUrl: saved.boxartUrl,
          bannerUrl: saved.bannerUrl,
          isErotic: saved.isErotic,
        },
    )
    onClose()
    toast.success('Game saved')
    try {
      await refreshLists()
    } catch (error) {
      console.error('Error invalidating game cache:', error)
      router.refresh()
    }
  }

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      titleRef.current?.focus()
      return setTitleError('Enter a title')
    }
    const refusedImage = GAME_IMAGE_KEYS.find((key) =>
      getImageAddressError(images[key], canUseAnyAddress),
    )
    if (refusedImage) return setActiveImage(refusedImage)

    mutation.mutate({
      id: game.id,
      title: trimmedTitle,
      systemId: game.systemId,
      imageUrl: images.imageUrl.trim() || null,
      boxartUrl: images.boxartUrl.trim() || null,
      bannerUrl: images.bannerUrl.trim() || null,
      isErotic,
    })
  }

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && !mutation.isPending && onClose()}>
      <DialogContent
        className="max-w-190"
        closeOnBackdropClick={false}
        closeOnEscape={!mutation.isPending}
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle>Edit game</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <LockableFieldset isLocked={mutation.isPending} className="min-w-0 space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor={`${formId}-title`} className="block font-medium">
                  Title
                </label>
                <Input
                  ref={titleRef}
                  id={`${formId}-title`}
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value)
                    setTitleError(undefined)
                  }}
                  required
                  maxLength={100}
                  aria-invalid={Boolean(titleError)}
                  aria-describedby={`${formId}-title-hint`}
                />
                <p
                  id={`${formId}-title-hint`}
                  className={titleError ? 'text-sm text-danger' : 'text-sm text-soft'}
                >
                  {titleError ?? 'Up to 100 characters'}
                </p>
              </div>
              <div className="space-y-2">
                <label htmlFor={`${formId}-system`} className="block font-medium">
                  System
                </label>
                <Input
                  id={`${formId}-system`}
                  value={game.system.name}
                  disabled
                  aria-describedby={`${formId}-system-hint`}
                />
                <p id={`${formId}-system-hint`} className="text-sm text-soft">
                  Cannot be changed
                </p>
              </div>
            </div>

            <fieldset className="min-w-0 space-y-4">
              <legend className="mb-2 font-medium">Images</legend>
              <SegmentedControl
                label="Image to edit"
                options={GAME_IMAGE_KEYS.map((key) => ({
                  value: key,
                  label: GAME_IMAGE_LABELS[key],
                }))}
                value={activeImage}
                onChange={setActiveImage}
                className="grid w-full"
              />
              <GameImageField
                name={GAME_IMAGE_LABELS[activeImage]}
                gameTitle={title}
                system={game.system}
                isWide={activeImage === 'bannerUrl'}
                value={images[activeImage]}
                onChange={(address) =>
                  setImages((current) => ({ ...current, [activeImage]: address }))
                }
                onUseForAll={() => {
                  const address = images[activeImage]
                  setImages({ imageUrl: address, boxartUrl: address, bannerUrl: address })
                }}
                canUseAnyAddress={canUseAnyAddress}
                canSearchIgdb={roleIncludesRole(viewer.role, Role.MODERATOR)}
              />
            </fieldset>

            <AdultContentField
              checked={isErotic}
              onChange={setIsErotic}
              disabled={mutation.isPending}
            />

            {mutation.error && (
              <p role="alert" className="text-danger">
                {getErrorMessage(mutation.error)}
              </p>
            )}

            <DialogFooter>
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" isLoading={mutation.isPending}>
                Save changes
              </Button>
            </DialogFooter>
          </LockableFieldset>
        </form>
      </DialogContent>
    </Dialog>
  )
}
