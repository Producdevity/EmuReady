import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CreateBanModal from '@/app/admin/user-bans/components/CreateBanModal'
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
  },
}))

vi.mock('@/features/users/client/hooks/useUserOptions', () => ({ useUserOptions: () => [] }))

beforeEach(() => {
  mocks.preselectedUser = undefined
  vi.clearAllMocks()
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
