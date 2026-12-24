import { CACHE_DURATIONS } from '@/data/constants'
import { api } from '@/lib/api'
import { getImageDisplayName } from '@/lib/rawg-utils'
import { ImageResults } from './ImageResults'

interface Props {
  search: string
  systemName: string | undefined
  isAllTypes: boolean
  selectedUrl: string
  onPick: (url: string) => void
}

export function RawgImages(props: Props) {
  const { search, systemName } = props
  const hasSystem = !systemName || search.toLowerCase().includes(systemName.toLowerCase())
  const query = api.rawg.searchGameImages.useQuery(
    {
      query: hasSystem ? search : `${search} ${systemName}`,
      includeScreenshots: props.isAllTypes,
    },
    { staleTime: CACHE_DURATIONS.MEDIUM },
  )
  const images =
    query.data &&
    Object.values(query.data)
      .flat()
      .map((image) => ({ url: image.url, label: getImageDisplayName(image) }))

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
