import { useState } from 'react'
import { FormDialog } from '@/components/admin'
import { FormField, TextArea } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { formatCountLabel } from '@/utils/text'

export type VoteCountChange = 'nullify' | 'restore'

const MAX_REASON_LENGTH = 500

interface Props {
  change: VoteCountChange
  user: { id: string; name: string }
  summary: { totalVotes: number; nullifiedVotes: number }
  onClose: () => void
}

/** Votes that are not counted stay in the log, so both directions can be undone. */
export function VoteCountDialog(props: Props) {
  const { change, user, summary } = props
  const utils = api.useUtils()
  const [reason, setReason] = useState('')

  async function finish(message: string) {
    toast.success(message)
    await Promise.all([utils.voteInvestigation.invalidate(), utils.users.invalidate()])
    props.onClose()
  }

  const nullify = api.voteInvestigation.nullifyVotes.useMutation({
    onSuccess: () => finish(`The votes of ${user.name} are not counted`),
  })
  const restore = api.voteInvestigation.restoreVotes.useMutation({
    onSuccess: () => finish(`The votes of ${user.name} are counted again`),
  })
  const failure = nullify.error ?? restore.error
  const isNullifying = change === 'nullify'

  return (
    <FormDialog
      title={
        isNullifying
          ? `Do not count the votes of ${user.name}?`
          : `Count the votes of ${user.name} again?`
      }
      description={
        isNullifying
          ? `${formatCountLabel('vote', summary.totalVotes)} on reports and every vote on comments are no longer counted, and the trust from them is reversed. They stay in the log and can be counted again.`
          : `${formatCountLabel('vote', summary.nullifiedVotes)} on reports and comments count again, and so does the trust from them.`
      }
      submitLabel={isNullifying ? 'Do not count votes' : 'Count votes again'}
      submitVariant={isNullifying ? 'danger' : undefined}
      cancelLabel={isNullifying ? 'Keep votes' : 'Cancel'}
      isSaving={nullify.isPending || restore.isPending}
      isSubmitDisabled={!reason.trim()}
      error={failure ? getErrorMessage(failure, 'Failed to change the votes.') : undefined}
      onClose={props.onClose}
      onSubmit={() => {
        const input = { userId: user.id, reason: reason.trim() }
        if (isNullifying) nullify.mutate(input)
        else restore.mutate(input)
      }}
    >
      <FormField label="Reason" hint="Kept in the audit log." isRequired>
        {(field) => (
          <TextArea
            {...field}
            rows={2}
            maxLength={MAX_REASON_LENGTH}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        )}
      </FormField>
    </FormDialog>
  )
}
