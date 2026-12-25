import { Button } from '@/components/ui'
import { formatCountLabel } from '@/utils/text'
import { StickyBar } from './StickyBar'

interface Props {
  changeCount: number
  isSaving: boolean
  onCancel: () => void
  /** The bar submits the form with this id. */
  formId: string
}

export function SaveBar(props: Props) {
  if (props.changeCount === 0) return null

  return (
    <StickyBar text={formatCountLabel('change', props.changeCount)}>
      <Button variant="secondary" onClick={props.onCancel} disabled={props.isSaving}>
        Cancel
      </Button>
      <Button type="submit" form={props.formId} isLoading={props.isSaving}>
        Save changes
      </Button>
    </StickyBar>
  )
}
