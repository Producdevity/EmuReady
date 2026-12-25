import { uniqueBy } from 'remeda'
import { CACHE_DURATIONS } from '@/data/constants'
import { api } from '@/lib/api'
import { getImageDisplayName } from '@/lib/tgdb-utils'
import { ImageResults } from './ImageResults'

interface Props {
  search: string
  systemKey: string | null | undefined
  isAllTypes: boolean
  selectedUrl: string
  onPick: (url: string) => void
}

export function TgdbImages(props: Props) {
  const query = api.tgdb.searchGameImages.useQuery(
    { query: props.search, systemKey: props.systemKey },
    { staleTime: CACHE_DURATIONS.MEDIUM },
  )
  const images =
    query.data &&
    uniqueBy(
      Object.values(query.data)
        .flat()
        .filter((image) => props.isAllTypes || image.type === 'boxart'),
      (image) => image.url,
    ).map((image) => ({ url: image.url, label: getImageDisplayName(image) }))

  return (
    <ImageResults
      images={images}
      isError={query.isError}
      onRetry={() => void query.refetch()}
      selectedUrl={props.selectedUrl}
      onPick={props.onPick}
    />
  )
}
