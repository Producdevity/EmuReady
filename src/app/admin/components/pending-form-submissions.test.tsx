import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import CategoryFormModal from '@/app/admin/emulators/[emulatorId]/custom-fields/components/CategoryFormModal'
import CreateBanModal from '@/app/admin/user-bans/components/CreateBanModal'
import EditVerifiedDeveloperModal from '@/app/admin/verified-developers/components/EditVerifiedDeveloperModal'
import VerifyDeveloperModal from '@/app/admin/verified-developers/components/VerifyDeveloperModal'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'

const mocks = vi.hoisted(() => ({ submitted: vi.fn(), completion: Promise.withResolvers<void>() }))
function useDeferredMutation() {
  const [isPending, setPending] = useState(false)
  async function mutateAsync(input: unknown) {
    mocks.submitted(input)
    setPending(true)
    try {
      await mocks.completion.promise
    } finally {
      setPending(false)
    }
  }
  return { mutateAsync, isPending }
}
vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ user: { id: 'clerk-user' } }) }))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/api', () => ({
  api: {
    useUtils: () => ({
      customFieldCategories: {
        getByEmulator: { invalidate: vi.fn().mockResolvedValue(undefined) },
      },
    }),
    users: {
      me: {
        useQuery: () => ({
          isSuccess: true,
          data: { role: Role.SUPER_ADMIN, permissions: [PERMISSIONS.MANAGE_USER_BANS] },
        }),
      },
      getUserById: {
        useQuery: () => ({
          data: {
            id: 'user-1',
            name: 'Target User',
            role: Role.USER,
            profileImage: null,
            trustScore: 10,
          },
        }),
      },
    },
    customFieldCategories: {
      create: { useMutation: useDeferredMutation },
      update: { useMutation: useDeferredMutation },
    },
    userBans: { create: { useMutation: useDeferredMutation } },
    emulators: {
      get: {
        useQuery: () => ({ data: { emulators: [{ id: 'emulator-1', name: 'Emulator One' }] } }),
      },
    },
    verifiedDevelopers: {
      verifyDeveloper: { useMutation: useDeferredMutation },
      updateVerifiedDeveloper: { useMutation: useDeferredMutation },
    },
  },
}))
vi.mock('@/features/users/client/hooks/useUserOptions', () => ({
  useUserOptions: () => [{ id: 'user-1', name: 'User One' }],
}))
vi.mock('@/features/emulators/client/hooks/useEmulatorOptions', () => ({
  useEmulatorOptions: () => [{ id: 'emulator-1', name: 'Emulator One' }],
}))
beforeEach(() => {
  vi.clearAllMocks()
  mocks.completion = Promise.withResolvers<void>()
})

const cases = ['developer', 'category', 'ban', 'editDeveloper'] as const
it.each(
  cases.flatMap((kind) => [
    { kind, reopen: false },
    { kind, reopen: true },
  ]),
)('keeps $kind submission state across a reopen=$reopen session', async ({ kind, reopen }) => {
  const onClose = vi.fn()
  const onSuccess = vi.fn()
  function view(isOpen: boolean) {
    const callbacks = { isOpen, onClose, onSuccess }
    switch (kind) {
      case 'developer':
        return <VerifyDeveloperModal {...callbacks} />
      case 'category':
        return <CategoryFormModal {...callbacks} emulatorId="emulator-1" />
      case 'ban':
        return <CreateBanModal {...callbacks} userId="user-1" />
      case 'editDeveloper':
        return (
          <EditVerifiedDeveloperModal
            {...callbacks}
            verifiedDeveloper={{
              id: 'verification-1',
              emulatorId: 'emulator-1',
              emulator: { id: 'emulator-1', name: 'Emulator One' },
              notes: '',
              user: { name: 'Developer', email: 'developer@example.com' },
            }}
          />
        )
    }
  }
  const rendered = render(view(true))
  if (kind === 'developer') {
    for (const [field, option] of [
      ['User', 'User One'],
      ['Emulator', 'Emulator One'],
    ]) {
      fireEvent.click(screen.getByRole('combobox', { name: field }))
      fireEvent.click(screen.getByRole('option', { name: option }))
    }
  }
  if (kind === 'category')
    fireEvent.change(screen.getByLabelText('Category Name'), { target: { value: 'Graphics' } })
  if (kind === 'ban')
    fireEvent.change(
      screen.getByPlaceholderText('Provide a clear reason for banning this user...'),
      { target: { value: 'Spam' } },
    )
  const submitLabel = {
    developer: 'Verify Developer',
    category: 'Create',
    ban: 'Ban User Permanently',
    editDeveloper: 'Update',
  }[kind]
  fireEvent.click(screen.getByRole('button', { name: submitLabel }))
  await waitFor(() => expect(mocks.submitted).toHaveBeenCalledOnce())
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(onClose).not.toHaveBeenCalled()
  if (reopen) {
    rendered.rerender(view(false))
    rendered.rerender(view(true))
  }
  if (reopen && kind === 'ban')
    fireEvent.change(
      screen.getByPlaceholderText('Provide a clear reason for banning this user...'),
      { target: { value: 'New reason' } },
    )
  expect(screen.getByRole('button', { name: 'Loading...' })).toBeDisabled()
  await act(async () => {
    mocks.completion.resolve()
  })
  expect(onSuccess).toHaveBeenCalledOnce()
  expect(onClose).toHaveBeenCalledTimes(reopen ? 0 : 1)
  expect(screen.getByRole('button', { name: submitLabel })).toBeEnabled()
})
