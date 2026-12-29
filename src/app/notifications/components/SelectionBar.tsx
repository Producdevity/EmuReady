import { Button, StableLabel } from '@/components/ui'

interface Props {
  selectedCount: number
  itemCount: number
  onSelectAll: () => void
  onMarkRead: () => void
  onDelete: () => void
}

export function SelectionBar(props: Props) {
  const isDisabled = props.selectedCount === 0

  return (
    <div
      data-bottom-bar
      className="sticky bottom-4 z-20 mt-6 flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-card bg-card-face px-4 py-3 shadow-floating desk:px-5"
    >
      <output className="mr-auto font-semibold max-sm:basis-full">
        {props.selectedCount} selected
      </output>
      <Button variant="secondary" size="sm" onClick={props.onSelectAll}>
        <StableLabel
          label={props.selectedCount === props.itemCount ? 'Select none' : 'Select all'}
          labels={['Select all', 'Select none']}
        />
      </Button>
      <Button variant="secondary" size="sm" disabled={isDisabled} onClick={props.onMarkRead}>
        Mark as read
      </Button>
      <Button variant="danger" size="sm" disabled={isDisabled} onClick={props.onDelete}>
        Delete
      </Button>
    </div>
  )
}
