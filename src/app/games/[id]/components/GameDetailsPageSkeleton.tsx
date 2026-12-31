import { ListSkeleton } from '@/components/ui/ListSkeleton'
import { Skeleton } from '@/components/ui/Skeleton'
import { type GamePreview } from './game-preview'
import { GameDeviceSkeleton } from './GameDeviceSkeleton'
import { GameHeadingLayout } from './GameHeadingLayout'

interface Props {
  preview?: GamePreview
}

export function GameDetailsPageSkeleton(props: Props) {
  const { preview } = props

  return (
    <div aria-busy className="page-width pt-5 pb-16 desk:pt-5.5">
      <output className="sr-only">Loading game</output>
      <GameHeadingLayout
        title={preview?.title ?? null}
        cover={preview?.cover ?? null}
        details={
          <>
            {preview ? preview.systemName : <Skeleton className="my-1 h-4 w-32" />}
            <Skeleton className="my-1 h-4 w-32" />
          </>
        }
        device={<GameDeviceSkeleton />}
        actions={<Skeleton className="h-10 w-32 rounded-button-sm" />}
      >
        <Skeleton className="h-120 rounded-card desk:h-37.5" />
      </GameHeadingLayout>
      <div className="grid grid-cols-1 gap-x-6.5 gap-y-6 desk:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[20.75rem_minmax(0,1fr)] xl:gap-x-9">
        <div className="space-y-4">
          <Skeleton className="h-11.5 rounded-track" />
          <Skeleton className="h-72 rounded-card" />
        </div>
        <div className="space-y-5">
          <Skeleton className="h-9 w-64" />
          <ListSkeleton rows={6} />
        </div>
      </div>
    </div>
  )
}
