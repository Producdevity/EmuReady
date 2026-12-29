import { useUser } from '@clerk/nextjs'
import { uniqueBy } from 'remeda'
import { INTEGRATED_GRAPHICS_ID } from '@/features/reports/shared/pc-graphics'
import { api } from '@/lib/api'
import { graphicsLabel } from '@/utils/hardware-label'

export function useMyGraphics(options: { enabled: boolean }) {
  const { isSignedIn } = useUser()
  const presetsQuery = api.pcListings.presets.get.useQuery(
    {},
    { enabled: options.enabled && isSignedIn === true },
  )
  const cards = (presetsQuery.data ?? []).map((preset) => ({
    id: preset.gpuId ?? INTEGRATED_GRAPHICS_ID,
    name: graphicsLabel(preset.gpu),
  }))
  return uniqueBy(cards, (card) => card.id)
}
