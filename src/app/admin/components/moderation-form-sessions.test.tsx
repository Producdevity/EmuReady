import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminQuotaDialog } from '@/app/admin/api-access/components/AdminQuotaDialog'
import CreateBanModal from '@/app/admin/user-bans/components/CreateBanModal'
import EditVerifiedDeveloperModal from '@/app/admin/verified-developers/components/EditVerifiedDeveloperModal'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role, type User } from '@orm'

const mocks = vi.hoisted(
  (): {
    preselectedUser: Pick<User, 'id' | 'name' | 'role' | 'profileImage' | 'trustScore'> | undefined
    createBan: ReturnType<typeof vi.fn>
  } => ({ preselectedUser: undefined, createBan: vi.fn() }),
)
vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ user: { id: 'clerk-1' } }) }))
vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/api', () => ({
  api: {
    users: {
      me: {
        useQuery: () => ({
          isSuccess: true,
          data: { role: Role.SUPER_ADMIN, permissions: [PERMISSIONS.MANAGE_USER_BANS] },
        }),
      },
      getUserById: { useQuery: () => ({ data: mocks.preselectedUser }) },
    },
    userBans: { create: { useMutation: () => ({ mutate: mocks.createBan, isPending: false }) } },
    verifiedDevelopers: {
      updateVerifiedDeveloper: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
    },
  },
}))

vi.mock('@/features/users/client/hooks/useUserOptions', () => ({ useUserOptions: () => [] }))
vi.mock('@/features/emulators/client/hooks/useEmulatorOptions', () => ({
  useEmulatorOptions: () => [{ id: 'emulator-1', name: 'Emulator One' }],
}))

beforeEach(() => {
  mocks.preselectedUser = undefined
  vi.clearAllMocks()
})

describe('quota form sessions', () => {
  it('keeps an unchanged expiry at the same instant in a non-UTC timezone', async () => {
    const previous = process.env.TZ
    const clock = vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-11-01T12:00:00Z').getTime())
    process.env.TZ = 'America/New_York'
    try {
      const onSubmit = vi.fn().mockResolvedValue(true)
      const onClose = vi.fn()
      render(
        <AdminQuotaDialog
          keyId="expiring"
          keys={[
            {
              id: 'expiring',
              name: 'Expiry',
              expiresAt: new Date('2027-01-15T15:30:00Z'),
              monthlyQuota: 100,
              weeklyQuota: 20,
              burstQuota: 5,
            },
          ]}
          isSubmitting={false}
          onSubmit={onSubmit}
          onClose={onClose}
        />,
      )
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
      await waitFor(() =>
        expect(onSubmit).toHaveBeenCalledWith(
          expect.objectContaining({ expiresAt: '2027-01-15T15:30:00.000Z' }),
        ),
      )
    } finally {
      clock.mockRestore()
      if (previous === undefined) delete process.env.TZ
      else process.env.TZ = previous
    }
  })

  it('closes the dialog after a saved change and keeps it open when saving fails', async () => {
    const onClose = vi.fn()
    const keys = [
      { id: 'k', name: 'Key', expiresAt: null, monthlyQuota: 100, weeklyQuota: 20, burstQuota: 5 },
    ]
    const failing = vi.fn().mockResolvedValue(false)
    const view = render(
      <AdminQuotaDialog
        keyId="k"
        keys={keys}
        isSubmitting={false}
        onSubmit={failing}
        onClose={onClose}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(failing).toHaveBeenCalled())
    expect(onClose).not.toHaveBeenCalled()

    const saving = vi.fn().mockResolvedValue(true)
    view.rerender(
      <AdminQuotaDialog
        keyId="k"
        keys={keys}
        isSubmitting={false}
        onSubmit={saving}
        onClose={onClose}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })

  const key = {
    id: 'key-1',
    name: 'First key',
    monthlyQuota: 100,
    weeklyQuota: 20,
    burstQuota: 5,
    expiresAt: null,
  }
  const callbacks = {
    onClose: vi.fn(),
    onSubmit: vi.fn().mockResolvedValue(true),
    isSubmitting: false,
  }

  it('keeps a draft during a refetch and resets it after closing', () => {
    const view = render(<AdminQuotaDialog {...callbacks} keyId={key.id} keys={[key]} />)
    fireEvent.change(screen.getByDisplayValue('100'), { target: { value: '333' } })
    const refreshed = { ...key, monthlyQuota: 200 }
    view.rerender(<AdminQuotaDialog {...callbacks} keyId={key.id} keys={[refreshed]} />)
    expect(screen.getByDisplayValue('333')).toBeInTheDocument()
    view.rerender(<AdminQuotaDialog {...callbacks} keyId="" keys={[refreshed]} />)
    view.rerender(<AdminQuotaDialog {...callbacks} keyId={key.id} keys={[refreshed]} />)
    expect(screen.getByDisplayValue('200')).toBeInTheDocument()
  })

  it('starts with the selected key’s quotas when switching records', () => {
    const second = { ...key, id: 'key-2', monthlyQuota: 400 }
    const view = render(<AdminQuotaDialog {...callbacks} keyId={key.id} keys={[key, second]} />)
    fireEvent.change(screen.getByDisplayValue('100'), { target: { value: '333' } })
    view.rerender(<AdminQuotaDialog {...callbacks} keyId={second.id} keys={[key, second]} />)
    expect(screen.getByDisplayValue('400')).toBeInTheDocument()
    expect(screen.queryByDisplayValue('333')).not.toBeInTheDocument()
  })
})

describe('verified developer sessions', () => {
  const record = {
    id: 'verification-1',
    emulatorId: 'emulator-1',
    emulator: { id: 'emulator-1', name: 'Emulator One' },
    notes: 'Original notes',
    user: { name: 'Developer', email: 'developer@example.com' },
  }
  const callbacks = { onClose: vi.fn(), onSuccess: vi.fn() }

  it('keeps edited notes across a refetch and resets them on reopening', () => {
    const view = render(
      <EditVerifiedDeveloperModal {...callbacks} isOpen verifiedDeveloper={record} />,
    )
    fireEvent.change(screen.getByLabelText('Notes (Optional)'), {
      target: { value: 'Unsaved draft' },
    })
    view.rerender(
      <EditVerifiedDeveloperModal {...callbacks} isOpen verifiedDeveloper={{ ...record }} />,
    )
    expect(screen.getByLabelText('Notes (Optional)')).toHaveValue('Unsaved draft')
    view.rerender(
      <EditVerifiedDeveloperModal {...callbacks} isOpen={false} verifiedDeveloper={record} />,
    )
    view.rerender(<EditVerifiedDeveloperModal {...callbacks} isOpen verifiedDeveloper={record} />)
    expect(screen.getByLabelText('Notes (Optional)')).toHaveValue('Original notes')
  })

  it('clears a draft when selecting a different verification', () => {
    const view = render(
      <EditVerifiedDeveloperModal {...callbacks} isOpen verifiedDeveloper={record} />,
    )
    fireEvent.change(screen.getByLabelText('Notes (Optional)'), {
      target: { value: 'Unsaved draft' },
    })
    view.rerender(
      <EditVerifiedDeveloperModal
        {...callbacks}
        isOpen
        verifiedDeveloper={{ ...record, id: 'verification-2', notes: 'Second record' }}
      />,
    )
    expect(screen.getByLabelText('Notes (Optional)')).toHaveValue('Second record')
  })
})

describe('preselected ban targets', () => {
  const callbacks = { onClose: vi.fn(), onSuccess: vi.fn() }

  it('shows an asynchronously loaded target without copying it into form state', () => {
    const view = render(<CreateBanModal {...callbacks} isOpen userId="user-1" />)
    expect(screen.queryByText('Target User')).not.toBeInTheDocument()
    mocks.preselectedUser = {
      id: 'user-1',
      name: 'Target User',
      role: Role.USER,
      profileImage: null,
      trustScore: 10,
    }
    view.rerender(<CreateBanModal {...callbacks} isOpen userId="user-1" />)
    expect(screen.getByText('Target User')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'User to ban *' })).not.toBeInTheDocument()
  })

  it('does not retain the previous user while a different target is loading', () => {
    mocks.preselectedUser = {
      id: 'user-1',
      name: 'First User',
      role: Role.USER,
      profileImage: null,
      trustScore: 10,
    }
    const view = render(<CreateBanModal {...callbacks} isOpen userId="user-1" />)
    view.rerender(<CreateBanModal {...callbacks} isOpen userId="user-2" />)
    expect(screen.queryByText('First User')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ban User Permanently' })).toBeDisabled()
  })
})
