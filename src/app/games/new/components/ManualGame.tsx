import Link from 'next/link'
import { type ReactNode, type SubmitEvent, useId, useRef, useState } from 'react'
import { type AddingGame } from '@/app/games/new/useAddGame'
import { AdultContentField } from '@/components/games/AdultContentField'
import { getImageAddressError } from '@/components/games/images/game-image'
import { GameImageField } from '@/components/games/images/GameImageField'
import { AsideLayout, Autocomplete, Button, Card, Input, LockableFieldset } from '@/components/ui'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { canUseAnyGameImageUrl } from '@/utils/game-image-access'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { KnownGameNote } from './KnownGameNote'

interface Props {
  viewer: NonNullable<RouterOutput['users']['me']>
  adding: AddingGame
  tabs: ReactNode
  searchHref: string
}

export function ManualGame(props: Props) {
  const formId = useId()
  const titleRef = useRef<HTMLInputElement>(null)
  const systemRef = useRef<HTMLButtonElement>(null)
  const coverRef = useRef<HTMLInputElement>(null)
  const bannerRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState('')
  const [systemId, setSystemId] = useState<string | null>(null)
  const [imageUrl, setImageUrl] = useState('')
  const [bannerUrl, setBannerUrl] = useState('')
  const [isErotic, setIsErotic] = useState(false)
  const [isIncomplete, setIsIncomplete] = useState(false)

  const systemsQuery = api.systems.get.useQuery()
  const canUseAnyAddress = canUseAnyGameImageUrl(props.viewer)
  const trimmedTitle = title.trim()
  const titleError = isIncomplete && !trimmedTitle ? 'Enter a title' : null
  const systemError = isIncomplete && !systemId ? 'Choose a system' : null
  const knownGameId = props.adding.getKnownGameId(trimmedTitle, systemId)
  const imageFieldProps = {
    gameTitle: title,
    system: systemsQuery.data?.find((system) => system.id === systemId),
    canUseAnyAddress,
    canSearchIgdb: roleIncludesRole(props.viewer.role, Role.MODERATOR),
  }

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    setIsIncomplete(!trimmedTitle || !systemId)
    if (!trimmedTitle) return titleRef.current?.focus()
    if (!systemId) return systemRef.current?.focus()
    if (getImageAddressError(imageUrl, canUseAnyAddress)) return coverRef.current?.focus()
    if (getImageAddressError(bannerUrl, canUseAnyAddress)) return bannerRef.current?.focus()

    void props.adding.addGame({
      title: trimmedTitle,
      systemId,
      imageUrl: imageUrl.trim() || null,
      bannerUrl: bannerUrl.trim() || null,
      isErotic,
    })
  }

  return (
    <AsideLayout
      aside={
        <Card className="space-y-4">
          <div>
            <h2 className="text-section">Images from a search</h2>
            <p className="mt-1 text-soft">IGDB and TheGamesDB fill in title, system and images.</p>
          </div>
          <Button asChild variant="secondary">
            <Link href={props.searchHref}>Search IGDB</Link>
          </Button>
          {knownGameId && (
            <div role="alert" className="space-y-1">
              <KnownGameNote gameId={knownGameId} />
              <Link href={`/games/${knownGameId}`} className="font-medium text-accent">
                View game
              </Link>
            </div>
          )}
          <Button
            type="submit"
            form={formId}
            size="lg"
            isFullWidth
            isLoading={props.adding.isPending}
          >
            Add game
          </Button>
        </Card>
      }
    >
      {props.tabs}
      <Card>
        <form id={formId} noValidate onSubmit={handleSubmit}>
          <LockableFieldset isLocked={props.adding.isPending} className="min-w-0 space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={`${formId}-title`} className="mb-2 block font-medium">
                  Title
                </label>
                <Input
                  ref={titleRef}
                  id={`${formId}-title`}
                  placeholder="For example Mario Kart 8 Deluxe"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  required
                  aria-invalid={Boolean(titleError)}
                  aria-describedby={titleError ? `${formId}-title-error` : undefined}
                />
                {titleError && (
                  <p id={`${formId}-title-error`} role="alert" className="mt-2 text-sm text-danger">
                    {titleError}
                  </p>
                )}
              </div>
              <div>
                <Autocomplete
                  ref={systemRef}
                  label="System"
                  placeholder="Choose a system"
                  searchPlaceholder="Search systems"
                  options={systemsQuery.data ?? []}
                  disabled={!systemsQuery.data}
                  value={systemId}
                  onChange={setSystemId}
                  aria-required
                  aria-invalid={Boolean(systemError)}
                  aria-describedby={systemError ? `${formId}-system-error` : undefined}
                />
                {systemError && (
                  <p
                    id={`${formId}-system-error`}
                    role="alert"
                    className="mt-2 text-sm text-danger"
                  >
                    {systemError}
                  </p>
                )}
              </div>
            </div>
            <GameImageField
              {...imageFieldProps}
              addressRef={coverRef}
              name="Cover"
              hint="Portrait, shown in lists"
              value={imageUrl}
              onChange={setImageUrl}
            />
            <GameImageField
              {...imageFieldProps}
              addressRef={bannerRef}
              name="Banner"
              hint="Landscape"
              isWide
              value={bannerUrl}
              onChange={setBannerUrl}
            />
            <AdultContentField
              checked={isErotic}
              onChange={setIsErotic}
              disabled={props.adding.isPending}
            />
          </LockableFieldset>
        </form>
      </Card>
    </AsideLayout>
  )
}
