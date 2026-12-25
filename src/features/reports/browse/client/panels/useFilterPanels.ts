import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type OptionFilter } from '@/features/reports/browse/shared/report-browse.schemas'

export type FilterPanelId =
  'hardware' | 'memory' | 'settings' | Exclude<OptionFilter, 'deviceIds' | 'socIds'>

/** Which panel is open, and whether the phone shows the sheet with all filters. */
export function useFilterPanels() {
  const [panel, setPanel] = useState<FilterPanelId | null>(null)
  const [openedAt, setOpenedAt] = useState<number | null>(null)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const openerRef = useRef<HTMLElement | null>(null)

  // Safari does not focus a pressed button, so the row hands over itself.
  const openPanel = useCallback((next: FilterPanelId, opener: HTMLElement) => {
    openerRef.current = opener
    const { top, height } = opener.getBoundingClientRect()
    setOpenedAt(top + height / 2)
    setPanel(next)
  }, [])

  const closePanel = useCallback(() => {
    setPanel(null)
    const opener = openerRef.current
    openerRef.current = null
    // In the sheet the row is hidden behind the panel, so it takes the focus once it is back.
    requestAnimationFrame(() => opener?.focus())
  }, [])

  const setSheet = useCallback((isOpen: boolean) => {
    setIsSheetOpen(isOpen)
    setPanel(null)
  }, [])

  useEffect(() => {
    if (!panel) return
    // Dialogs and menus above the panel prevent the default when they close themselves.
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) closePanel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [closePanel, panel])

  const overlay = useMemo(
    () => ({
      openCount: (isSheetOpen ? 1 : 0) + (panel ? 1 : 0),
      closeTop: () => (panel ? closePanel() : setSheet(false)),
    }),
    [closePanel, isSheetOpen, panel, setSheet],
  )

  return {
    panel,
    /** Where in the window the row stands that opened the panel. */
    openedAt,
    closePanel,
    togglePanel: (id: FilterPanelId, opener: HTMLElement) =>
      panel === id ? closePanel() : openPanel(id, opener),
    isSheetOpen,
    setSheet,
    overlay,
  }
}

export type FilterPanels = ReturnType<typeof useFilterPanels>
