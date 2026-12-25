'use client'

import { SignInButton, useUser } from '@clerk/nextjs'
import { MessageSquare, Type } from 'lucide-react'
import { type KeyboardEvent, type SubmitEvent, useState } from 'react'
import { Button } from '@/components/ui'
import { useSubmitWithHumanVerification } from '@/features/human-verification/client'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { focusElement } from '@/utils/focusElement'
import { validateMarkdown } from '@/utils/markdown'

interface Props {
  parentId?: string
  editingComment?: { id: string; content: string }
  maxLength: number
  onSubmit: (data: {
    content: string
    parentId?: string
    humanVerificationToken?: string
  }) => Promise<unknown>
  onUpdate: (data: { commentId: string; content: string }) => Promise<unknown>
  onSuccess: () => void
  onCancel?: () => void
  isSaving: boolean
}

/** Runs after React has attached the editor, which can load later than this form. */
function focusEditor(editor: { focus: () => void } | null) {
  queueMicrotask(() => editor?.focus())
}

export function CommentForm(props: Props) {
  const { editingComment, parentId, isSaving } = props
  const { user } = useUser()
  const submitWithHumanVerification = useSubmitWithHumanVerification()
  const [content, setContent] = useState(editingComment?.content ?? '')
  const [isFormatting, setIsFormatting] = useState(false)
  const [isOpen, setIsOpen] = useState(Boolean(editingComment ?? parentId))
  const [hasClosed, setHasClosed] = useState(false)

  if (!user) {
    return (
      <p className="rounded-card bg-well p-4 text-center text-soft shadow-sunken">
        <SignInButton mode="modal">
          <button
            type="button"
            className="relative touch-area cursor-pointer font-semibold text-accent hover:underline"
          >
            Sign in
          </button>
        </SignInButton>{' '}
        to leave a comment.
      </p>
    )
  }

  if (!isOpen) {
    return (
      <button
        ref={hasClosed ? focusElement : undefined}
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex h-13 w-full cursor-text items-center gap-3 rounded-field bg-well px-4.5 text-left text-soft shadow-sunken"
      >
        <MessageSquare aria-hidden className="size-5" />
        Write a comment
      </button>
    )
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault()

    const trimmedContent = content.trim()
    if (!trimmedContent) {
      toast.error('Please enter a comment')
      return
    }

    const validation = validateMarkdown(content)
    if (!validation.isValid) {
      toast.error(`Invalid content: ${validation.errors[0]}`)
      return
    }

    try {
      if (editingComment) {
        await props.onUpdate({ commentId: editingComment.id, content: trimmedContent })
        toast.success('Comment updated')
      } else {
        await submitWithHumanVerification((humanVerificationToken) =>
          props.onSubmit({ content: trimmedContent, parentId, humanVerificationToken }),
        )
        toast.success('Comment posted')
      }
      close()
      props.onSuccess()
    } catch (error) {
      logger.error('[CommentForm] submit failed:', error)
      toast.error('Failed to submit comment. Please try again.')
    }
  }

  function close() {
    setContent('')
    setIsFormatting(false)
    setIsOpen(false)
    setHasClosed(true)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || (!event.metaKey && !event.ctrlKey)) return

    event.preventDefault()
    if (!isSaving) event.currentTarget.form?.requestSubmit()
  }

  return (
    <form onSubmit={handleSubmit}>
      <MarkdownEditor
        ref={focusEditor}
        value={content}
        onChange={setContent}
        placeholder={parentId ? 'Write a reply' : 'Write a comment'}
        rows={2}
        isGrowing
        isToolbarHidden={!isFormatting}
        maxLength={props.maxLength}
        disabled={isSaving}
        size={parentId ? 'sm' : undefined}
        onKeyDown={handleKeyDown}
      />
      <div className="mt-2 flex items-center gap-2.5">
        <Button
          variant="ghost"
          size="sm"
          icon={Type}
          aria-pressed={isFormatting}
          onClick={() => setIsFormatting(!isFormatting)}
          className="mr-auto"
        >
          Format
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => (props.onCancel ? props.onCancel() : close())}
          disabled={isSaving}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          isLoading={isSaving}
          disabled={!content.trim() || content.length > props.maxLength}
        >
          {editingComment ? 'Save changes' : 'Post'}
        </Button>
      </div>
    </form>
  )
}
