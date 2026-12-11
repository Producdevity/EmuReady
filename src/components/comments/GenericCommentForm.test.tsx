import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GenericCommentForm } from './GenericCommentForm'
import type { ReactNode } from 'react'

const testMocks = vi.hoisted(() => ({
  useUser: vi.fn<() => { user: { id: string } | null }>(() => ({ user: { id: 'user-1' } })),
  submitWithHumanVerification: vi.fn(
    async (callback: (humanVerificationToken: string) => Promise<void>) => {
      await callback('verification-token')
    },
  ),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('@clerk/nextjs', () => ({
  useUser: testMocks.useUser,
  SignInButton: (props: { children: ReactNode }) => props.children,
}))

vi.mock('@/features/human-verification/client', () => ({
  useSubmitWithHumanVerification: () => testMocks.submitWithHumanVerification,
}))

vi.mock('@/lib/toast', () => ({
  default: {
    error: testMocks.toastError,
    success: testMocks.toastSuccess,
  },
}))

vi.mock('@/lib/dynamic-imports', async () => {
  const actual = await vi.importActual<{ MarkdownEditor: unknown }>(
    '@/components/ui/form/MarkdownEditor',
  )

  return { MarkdownEditor: actual.MarkdownEditor }
})

describe('GenericCommentForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each([
    ['Cmd+Enter', { metaKey: true }],
    ['Ctrl+Enter', { ctrlKey: true }],
  ])('submits comments with %s', async (_shortcut, keyModifiers) => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)

    render(
      <GenericCommentForm
        placeholder="Write your comment..."
        maxLength={1000}
        onSubmit={onSubmit}
      />,
    )

    const editor = screen.getByRole('textbox')
    await user.type(editor, 'Runs well')

    fireEvent.keyDown(editor, { key: 'Enter', ...keyModifiers })

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          content: 'Runs well',
          humanVerificationToken: 'verification-token',
        }),
      )
    })
  })

  it('does not submit when Enter is pressed without a modifier key', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)

    render(
      <GenericCommentForm
        placeholder="Write your comment..."
        maxLength={1000}
        onSubmit={onSubmit}
      />,
    )

    const editor = screen.getByRole('textbox')
    await user.type(editor, 'Runs well')

    fireEvent.keyDown(editor, { key: 'Enter' })

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('uses the normal validation flow when the shortcut is pressed with empty content', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)

    render(
      <GenericCommentForm
        placeholder="Write your comment..."
        maxLength={1000}
        onSubmit={onSubmit}
      />,
    )

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', metaKey: true })

    await waitFor(() => {
      expect(testMocks.toastError).toHaveBeenCalledWith('Please enter a comment')
    })
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('offers signed-out visitors a way to sign in instead of the form', () => {
    testMocks.useUser.mockReturnValueOnce({ user: null })

    render(
      <GenericCommentForm
        placeholder="Write your comment..."
        maxLength={1000}
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: 'sign in' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })
})
