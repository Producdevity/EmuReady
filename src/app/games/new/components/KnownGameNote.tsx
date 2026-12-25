import { api } from '@/lib/api'
import { formatCountLabel } from '@/utils/text'

interface Props {
  gameId: string
}

export function KnownGameNote(props: Props) {
  const { data: facets } = api.gameReports.facets.useQuery({ gameId: props.gameId })
  const counts = [
    facets?.handheld.total && formatCountLabel('Handheld Report', facets.handheld.total),
    facets?.pc.total && formatCountLabel('PC Report', facets.pc.total),
  ].filter(Boolean)

  return (
    <p>
      {counts.length > 0
        ? `This game is already on EmuReady with ${counts.join(' and ')}.`
        : 'This game is already on EmuReady.'}
    </p>
  )
}
