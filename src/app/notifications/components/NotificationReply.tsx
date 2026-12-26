import { type SubmitEvent, useId, useState } from 'react'
import { type NotificationItem } from '@/app/notifications/notification'
import { Button, TextArea } from '@/components/ui'
import { CHAR_LIMITS } from '@/data/constants'
import { useSubmitWithHumanVerification } from '@/features/human-verification/client'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { focusElement } from '@/utils/focusElement'
import getErrorMessage from '@/utils/getErrorMessage'

interface Props {
  report: NonNullable<NotificationItem['details']['report']>
  commentId: string
  /** The person who wrote the comment. */
  name: string
  onPosted: () => void
}

export function NotificationReply(props: Props) {
  const { report, name } = props
  const id = useId()
  const [state, setState] = useState<'closed' | 'open' | 'posted'>('closed')
  const [content, setContent] = useState('')
  const reports = report.type === 'handheld' ? api.listings : api.pcListings
  const createComment = reports.createComment.useMutation()
  const submitWithHumanVerification = useSubmitWithHumanVerification()

  async function post(event: SubmitEvent) {
    event.preventDefault()
    try {
      await submitWithHumanVerification((humanVerificationToken) =>
        createComment.mutateAsync({
          reportId: report.id,
          parentId: props.commentId,
          content: content.trim(),
          humanVerificationToken,
        }),
      )
      trackEvent('comment_create', { report_type: report.type, is_reply: true })
      setState('posted')
      props.onPosted()
    } catch (error) {
      logger.error('[NotificationReply] reply failed:', error)
      toast.error(getErrorMessage(error, 'Your reply could not be posted'))
    }
  }

  if (state === 'posted') {
    return (
      <output className="mt-2 block text-soft" ref={focusElement} tabIndex={-1}>
        Your reply was posted.
      </output>
    )
  }

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        aria-expanded={state === 'open'}
        aria-controls={id}
        onClick={() => setState(state === 'open' ? 'closed' : 'open')}
      >
        Reply
      </Button>
      {state === 'open' && (
        <form id={id} onSubmit={post} className="mt-2.5">
          <TextArea
            ref={focusElement}
            aria-label={`Reply to ${name}`}
            placeholder={`Reply to ${name}`}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            rows={3}
            maxLength={CHAR_LIMITS.COMMENT}
            readOnly={createComment.isPending}
          />
          <div className="mt-2.5 flex justify-end gap-3">
            <Button
              variant="secondary"
              size="sm"
              disabled={createComment.isPending}
              onClick={() => setState('closed')}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              isLoading={createComment.isPending}
              disabled={content.trim() === ''}
            >
              Post reply
            </Button>
          </div>
        </form>
      )}
    </>
  )
}
