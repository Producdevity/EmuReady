'use client'

import { useUser } from '@clerk/nextjs'
import { ImageIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'
import { Button, Checkbox, ImageRenderer, Input, Modal, SegmentedControl } from '@/components/ui'
import { ImageSelectorSwitcher } from '@/components/ui/image-selectors'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import getImageUrl from '@/utils/getImageUrl'
import { hasRolePermission } from '@/utils/permissions'
import { sanitizeString } from '@/utils/validation'
import { Role } from '@orm'

type ImageField = 'imageUrl' | 'boxartUrl' | 'bannerUrl'

const imageLabels: Record<ImageField, string> = {
  imageUrl: 'Cover Image',
  boxartUrl: 'Box Art',
  bannerUrl: 'Banner',
}

interface Props {
  game: RouterOutput['games']['byId']
  onClose: () => void
}

export function GameEditModal(props: Props) {
  const formId = useId()
  const router = useRouter()
  const utils = api.useUtils()
  const { user } = useUser()
  const [title, setTitle] = useState(props.game.title)
  const [images, setImages] = useState<Record<ImageField, string>>({
    imageUrl: props.game.imageUrl ?? '',
    boxartUrl: props.game.boxartUrl ?? '',
    bannerUrl: props.game.bannerUrl ?? '',
  })
  const [isErotic, setIsErotic] = useState(props.game.isErotic)
  const [activeImage, setActiveImage] = useState<ImageField>('imageUrl')
  const [isSelectingImage, setIsSelectingImage] = useState(false)
  const [titleError, setTitleError] = useState<string>()

  const userQuery = api.users.me.useQuery(undefined, { enabled: !!user })
  const isModerator = hasRolePermission(userQuery.data?.role, Role.MODERATOR)

  const updateGame = api.games.update.useMutation({ onSuccess: handleSaved })
  const updateOwnPendingGame = api.games.updateOwnPendingGame.useMutation({
    onSuccess: handleSaved,
  })
  const mutation = isModerator ? updateGame : updateOwnPendingGame

  const systemName = props.game.system?.name ?? 'Unknown System'
  const imageUrl = images[activeImage]
  const imageLabel = imageLabels[activeImage]

  async function handleSaved(saved: RouterOutput['games']['update']) {
    // Reopening the editor before the refetch is done must start from the saved values.
    utils.games.byId.setData(
      { id: props.game.id },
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
    props.onClose()
    toast.success('Game updated successfully')
    try {
      await Promise.all([
        utils.games.byId.invalidate({ id: props.game.id }),
        utils.games.get.invalidate(),
      ])
    } catch (error) {
      console.error('Error invalidating game cache:', error)
      router.refresh()
    }
  }

  function setActiveImageUrl(url: string) {
    setImages((current) => ({ ...current, [activeImage]: url }))
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const sanitizedTitle = sanitizeString(title)
    if (!sanitizedTitle) return setTitleError('Title cannot be empty')

    mutation.mutate({
      id: props.game.id,
      title: sanitizedTitle,
      systemId: props.game.systemId,
      imageUrl: images.imageUrl || null,
      boxartUrl: images.boxartUrl || null,
      bannerUrl: images.bannerUrl || null,
      isErotic,
    })
  }

  return (
    <Modal
      isOpen
      onClose={props.onClose}
      title="Edit Game"
      description={systemName}
      size="2xl"
      isBusy={mutation.isPending}
      closeOnBackdropClick={false}
    >
      <form onSubmit={handleSubmit}>
        <fieldset disabled={mutation.isPending} className="min-w-0 space-y-6">
          <div className="space-y-2">
            <label htmlFor={`${formId}-title`} className="block text-sm font-medium">
              Title
            </label>
            <Input
              id={`${formId}-title`}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value)
                setTitleError(undefined)
              }}
              placeholder="Game title"
              required
              maxLength={100}
              aria-invalid={Boolean(titleError)}
              aria-describedby={titleError ? `${formId}-title-error` : undefined}
            />
            {titleError && (
              <p
                id={`${formId}-title-error`}
                role="alert"
                className="text-sm text-red-600 dark:text-red-400"
              >
                {titleError}
              </p>
            )}
          </div>

          <fieldset className="space-y-3">
            <legend className="mb-3 flex items-center gap-2 text-lg font-semibold">
              <ImageIcon className="size-5" aria-hidden="true" />
              Game Images
            </legend>
            <SegmentedControl
              label="Image to edit"
              options={[
                { value: 'imageUrl', label: imageLabels.imageUrl },
                { value: 'boxartUrl', label: imageLabels.boxartUrl },
                { value: 'bannerUrl', label: imageLabels.bannerUrl },
              ]}
              value={activeImage}
              onChange={setActiveImage}
              className="w-full"
            />
            <label htmlFor={`${formId}-image`} className="block text-sm font-medium">
              {imageLabel} URL
            </label>
            <Input
              id={`${formId}-image`}
              inputMode="url"
              value={imageUrl}
              onChange={(event) => setActiveImageUrl(event.target.value)}
              placeholder={`Enter ${imageLabel.toLowerCase()} URL`}
            />
            {imageUrl && (
              <ImageRenderer
                src={getImageUrl(imageUrl, title) ?? ''}
                alt={`${title} - ${imageLabel}`}
                width={400}
                height={200}
                className="h-48 w-full rounded-lg bg-gray-100 object-contain dark:bg-gray-900"
                unoptimized
              />
            )}
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setIsSelectingImage(true)}
                className="flex-1"
              >
                Search for {imageLabel}
              </Button>
              {imageUrl && (
                <Button variant="outline" onClick={() => setActiveImageUrl('')}>
                  Clear
                </Button>
              )}
            </div>
          </fieldset>

          {isModerator && (
            <div className="space-y-1">
              <Checkbox
                label="Mark as 18+ Content (Erotic)"
                checked={isErotic}
                onChange={(event) => setIsErotic(event.target.checked)}
                aria-describedby={`${formId}-erotic-hint`}
                className="font-medium"
              />
              <p
                id={`${formId}-erotic-hint`}
                className="ml-6 text-xs text-gray-500 dark:text-gray-400"
              >
                This game contains adult content and will be filtered based on user preferences
              </p>
            </div>
          )}

          <p className="text-sm text-gray-500 dark:text-gray-400">
            The system ({systemName}) cannot be changed. Create a new game entry if needed.
          </p>

          {mutation.error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {getErrorMessage(mutation.error)}
            </p>
          )}

          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={props.onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={mutation.isPending}>
              Save Changes
            </Button>
          </div>
        </fieldset>
      </form>

      <Modal
        isOpen={isSelectingImage}
        onClose={() => setIsSelectingImage(false)}
        title={`Select ${imageLabel}`}
        size="4xl"
      >
        <ImageSelectorSwitcher
          gameTitle={title}
          systemName={props.game.system?.name}
          tgdbPlatformId={props.game.system?.tgdbPlatformId ?? undefined}
          selectedImageUrl={imageUrl}
          onImageSelect={(url) => {
            setActiveImageUrl(url)
            setIsSelectingImage(false)
          }}
          onError={(message) => toast.error(message)}
          allowIgdbProvider={isModerator}
        />
      </Modal>
    </Modal>
  )
}
