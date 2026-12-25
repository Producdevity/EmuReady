import { useState } from 'react'
import { type RatingEntry } from '@/app/admin/performance/performance-scale'
import { FormDialog } from '@/components/admin'
import { Select } from '@/components/ui'
import { api } from '@/lib/api'
import getErrorMessage from '@/utils/getErrorMessage'
import { formatCountLabel } from '@/utils/text'

interface Props {
  rating: RatingEntry
  onClose: () => void
  onDeleted: () => void
}

/** For a rating that reports use. They get another rating before it goes. */
export function DeleteRatingDialog(props: Props) {
  const { rating } = props
  const [replacementId, setReplacementId] = useState<string>()
  const ratingsQuery = api.performanceScales.get.useQuery({})
  const deleteRating = api.performanceScales.delete.useMutation({ onSuccess: props.onDeleted })
  const others = (ratingsQuery.data ?? []).filter((other) => other.id !== rating.scaleId)
  const handheld = formatCountLabel('Handheld Report', rating._count.listings)
  const pc = formatCountLabel('PC Report', rating._count.pcListings)

  return (
    <FormDialog
      title={`Delete the rating ${rating.label}?`}
      description={`${handheld} and ${pc} have this rating.`}
      submitLabel="Move reports and delete"
      cancelLabel="Keep rating"
      submitVariant="destructive"
      isSaving={deleteRating.isPending}
      isSubmitDisabled={!replacementId}
      error={deleteRating.error ? getErrorMessage(deleteRating.error) : undefined}
      onClose={props.onClose}
      onSubmit={() =>
        deleteRating.mutate({ id: rating.scaleId, replacementId: Number(replacementId) })
      }
    >
      <Select
        label="Move the reports to"
        placeholder="Choose a rating"
        options={others.map((other) => ({ value: String(other.id), label: other.label }))}
        value={replacementId}
        onChange={setReplacementId}
      />
    </FormDialog>
  )
}
