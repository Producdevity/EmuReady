import { describe, expect, it, vi } from 'vitest'
import { Role } from '@orm'
import { canManageEmulator } from './emulator-management.policy'

function developers(verified: boolean) {
  return { isVerified: vi.fn().mockResolvedValue(verified) }
}

describe('canManageEmulator', () => {
  it('lets moderators manage every emulator without a lookup', async () => {
    const repository = developers(false)

    await expect(
      canManageEmulator({ id: 'mod', role: Role.MODERATOR }, 'emu', repository),
    ).resolves.toBe(true)
    expect(repository.isVerified).not.toHaveBeenCalled()
  })

  it('lets developers manage only the emulators they are verified for', async () => {
    const user = { id: 'dev', role: Role.DEVELOPER }

    await expect(canManageEmulator(user, 'emu', developers(true))).resolves.toBe(true)
    await expect(canManageEmulator(user, 'emu', developers(false))).resolves.toBe(false)
  })
})
