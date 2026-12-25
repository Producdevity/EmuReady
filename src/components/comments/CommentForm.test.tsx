import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CommentForm } from './CommentForm'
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

function renderForm(onSubmit = vi.fn()) {
  const onSuccess = vi.fn()
  render(
    <CommentForm
      maxLength={1000}
      onSubmit={onSubmit}
      onUpdate={vi.fn()}
      onSuccess={onSuccess}
      isSaving={false}
    />,
  )
  return { onSuccess }
}

async function openEditor() {
  await userEvent.click(screen.getByRole('button', { name: 'Write a comment' }))
  return screen.findByRole('textbox')
}

describe('CommentForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each([
    ['Cmd+Enter', { metaKey: true }],
    ['Ctrl+Enter', { ctrlKey: true }],
  ])('submits comments with %s', async (_shortcut, keyModifiers) => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)

    renderForm(onSubmit)

    const editor = await openEditor()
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

  it('opens the editor on request, with the focus in it, and closes it after posting', async () => {
    const user = userEvent.setup()
    const { onSuccess } = renderForm(vi.fn().mockResolvedValue(undefined))
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()

    expect(await openEditor()).toHaveFocus()
    await user.keyboard('Runs well')
    await user.click(screen.getByRole('button', { name: 'Post' }))

    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce())
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Write a comment' })).toBeInTheDocument()
  })

  it('shows the formatting buttons on request', async () => {
    const user = userEvent.setup()
    renderForm()
    await openEditor()
    expect(screen.queryByRole('button', { name: 'Bold' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Format' }))

    expect(screen.getByRole('button', { name: 'Bold' })).toBeVisible()
  })

  it('does not submit when Enter is pressed without a modifier key', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)

    renderForm(onSubmit)

    const editor = await openEditor()
    await user.type(editor, 'Runs well')

    fireEvent.keyDown(editor, { key: 'Enter' })

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('uses the normal validation flow when the shortcut is pressed with empty content', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)

    renderForm(onSubmit)

    fireEvent.keyDown(await openEditor(), { key: 'Enter', metaKey: true })

    await waitFor(() => {
      expect(testMocks.toastError).toHaveBeenCalledWith('Please enter a comment')
    })
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('offers signed-out visitors a way to sign in instead of the form', () => {
    testMocks.useUser.mockReturnValueOnce({ user: null })

    renderForm()

    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Write a comment' })).not.toBeInTheDocument()
  })
})
