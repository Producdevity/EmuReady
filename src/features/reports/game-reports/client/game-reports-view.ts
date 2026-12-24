import { type ReactNode } from 'react'
import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { type GameReportsState } from './useGameReportsState'

/** What the Handheld and the PC view of a game's reports both get. */
export interface GameReportsView {
  gameId: string
  facets: GameReportFacets
  state: GameReportsState
  canEdit: boolean
  tabs: ReactNode
  onPageChange: (page: number) => void
}
