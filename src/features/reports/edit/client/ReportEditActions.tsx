import { Button } from '@/components/ui'

interface Props {
  isSaving: boolean
  onCancel: () => void
}

export function ReportEditActions(props: Props) {
  return (
    <div className="flex justify-end gap-2">
      <Button variant="secondary" onClick={props.onCancel} disabled={props.isSaving}>
        Cancel
      </Button>
      <Button type="submit" isLoading={props.isSaving}>
        Save changes
      </Button>
    </div>
  )
}
