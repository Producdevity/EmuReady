import { ExternalLink } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Button } from '@/components/ui'
import { StickyBar } from './StickyBar'

interface Props {
  selectedIds: readonly string[]
  /** The entries on this page. */
  pageIds: readonly string[]
  onChange: (ids: string[]) => void
  /** Adds a button that opens every selected entry in its own tab. */
  getUrl?: (id: string) => string
  /** The buttons for what can be done with the selected entries. */
  children: ReactNode
}

export function BulkBar(props: Props) {
  const { selectedIds, getUrl } = props
  const [openedIds, setOpenedIds] = useState<readonly string[]>([])
  const waitingIds = selectedIds.filter((id) => !openedIds.includes(id))
  const hasOpenedSome = waitingIds.length < selectedIds.length

  if (selectedIds.length === 0) return null

  // Without permission for pop-ups a browser opens one tab per press, so the rest stays waiting.
  function openTabs(urlOf: (id: string) => string) {
    const opened: string[] = []
    for (const id of waitingIds.length > 0 ? waitingIds : selectedIds) {
      const tab = window.open(urlOf(id), '_blank')
      if (!tab) break
      tab.opener = null
      opened.push(id)
    }
    setOpenedIds((current) => [...current, ...opened])
  }

  return (
    <StickyBar text={`${selectedIds.length} selected`}>
      {selectedIds.length < props.pageIds.length && (
        <Button variant="secondary" size="sm" onClick={() => props.onChange([...props.pageIds])}>
          All on this page
        </Button>
      )}
      <Button variant="secondary" size="sm" onClick={() => props.onChange([])}>
        Clear
      </Button>
      {getUrl && (
        <Button variant="secondary" size="sm" icon={ExternalLink} onClick={() => openTabs(getUrl)}>
          {hasOpenedSome && waitingIds.length > 0
            ? `Open next tab, ${waitingIds.length} left`
            : 'Open in tabs'}
        </Button>
      )}
      {props.children}
    </StickyBar>
  )
}
