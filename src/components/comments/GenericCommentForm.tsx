'use client'

import { useUser, SignInButton } from '@clerk/nextjs'
import { useState, type SubmitEvent, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui'
import { useSubmitWithHumanVerification } from '@/features/human-verification/client'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import toast from '@/lib/toast'
import { validateMarkdown } from '@/utils/markdown'

interface Props {
  parentId?: string
  editingComment?: { id: string; content: string }
  placeholder: string
  maxLength: number

  onSubmit: (data: {
    content: string
    parentId?: string
    humanVerificationToken?: string
  }) => Promise<void>
  onUpdate?: (data: { commentId: string; content: string }) => Promise<void>
  onSuccess?: () => void
  onCancel?: () => void

  isCreating?: boolean
  isUpdating?: boolean
}

export function GenericCommentForm(props: Props) {
  const { user } = useUser()
  const [content, setContent] = useState(props.editingComment?.content ?? '')
  const submitWithHumanVerification = useSubmitWithHumanVerification()

  const isLoading = props.isCreating || props.isUpdating

  const handleSubmit = async (ev: SubmitEvent) => {
    ev.preventDefault()

    if (!user?.id) {
      toast.error('Please sign in to comment')
      return
    }

    if (!content.trim()) {
      toast.error('Please enter a comment')
      return
    }

    const validationResult = validateMarkdown(content)
    if (!validationResult.isValid) {
      toast.error(`Invalid content: ${validationResult.errors[0]}`)
      return
    }

    const trimmedContent = content.trim()
    if (!trimmedContent) {
      toast.error('Comment cannot be empty')
      return
    }

    try {
      if (props.editingComment && props.onUpdate) {
        await props.onUpdate({
          commentId: props.editingComment.id,
          content: trimmedContent,
        })
        toast.success('Comment updated successfully')
      } else {
        await submitWithHumanVerification((humanVerificationToken) => {
          return props.onSubmit({
            content: trimmedContent,
            parentId: props.parentId,
            humanVerificationToken,
          })
        })
        toast.success('Comment posted successfully')
      }

      setContent('')
      props.onSuccess?.()
    } catch (error) {
      console.error('Error submitting comment:', error)
      toast.error('Failed to submit comment. Please try again.')
    }
  }

  const handleCancel = () => {
    setContent(props.editingComment?.content ?? '')
    props.onCancel?.()
  }

  const handleEditorKeyDown = (ev: KeyboardEvent<HTMLTextAreaElement>) => {
    if (ev.key !== 'Enter' || (!ev.metaKey && !ev.ctrlKey)) return

    ev.preventDefault()
    if (isLoading) return

    ev.currentTarget.form?.requestSubmit()
  }

  if (!user) {
    return (
      <div className="mb-2 text-center p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
        <p className="text-gray-600 dark:text-gray-400">
          Please{' '}
          <SignInButton mode="modal">
            <button type="button" className="text-blue-600 hover:text-blue-700 cursor-pointer">
              sign in
            </button>
          </SignInButton>{' '}
          to leave a comment.
        </p>
      </div>
    )
  }

  const isReply = !!props.parentId

  return (
    <form onSubmit={handleSubmit} className={isReply ? 'mb-2' : 'mb-6'}>
      <MarkdownEditor
        value={content}
        onChange={setContent}
        placeholder={isReply ? 'Write your reply...' : props.placeholder}
        rows={isReply ? 2 : 3}
        maxLength={props.maxLength}
        disabled={isLoading}
        size={isReply ? 'sm' : undefined}
        onKeyDown={handleEditorKeyDown}
      />
      <div className="flex justify-end gap-2 mt-2 mb-8">
        {(!!props.editingComment || isReply) && props.onCancel && (
          <Button variant="outline" size="sm" onClick={handleCancel} disabled={isLoading}>
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          variant="primary"
          size="sm"
          isLoading={isLoading}
          disabled={!content.trim() || content.length > props.maxLength || isLoading}
        >
          {props.editingComment ? 'Save Changes' : isReply ? 'Reply' : 'Post Comment'}
        </Button>
      </div>
    </form>
  )
}
