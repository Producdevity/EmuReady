import { describe, expect, it } from 'vitest'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'
import {
  type AdminViewer,
  canOpenAdminPage,
  getActiveMenuItem,
  getAdminMenu,
  getAdminPage,
} from './menu'
import { ADMIN_ROUTES } from './routes'

const EMULATOR_ID = '00000000-0000-4000-a000-000000000001'
const OTHER_EMULATOR_ID = '00000000-0000-4000-a000-000000000002'

function viewer(role: Role, permissions: string[] = []): AdminViewer {
  return { id: 'viewer', role, permissions }
}

function hrefs(user: AdminViewer, emulatorIds: string[] = []) {
  return getAdminMenu(user, emulatorIds).flatMap((group) => group.items.map((item) => item.href))
}

const DEVELOPER = viewer(Role.DEVELOPER, [
  PERMISSIONS.MANAGE_EMULATORS,
  PERMISSIONS.MANAGE_CUSTOM_FIELDS,
])

describe('getAdminMenu', () => {
  it('follows single permissions for staff', () => {
    const items = hrefs(viewer(Role.MODERATOR, [PERMISSIONS.APPROVE_GAMES]))

    expect(items).toContain(ADMIN_ROUTES.GAME_APPROVALS)
    expect(items).toContain(ADMIN_ROUTES.LISTING_APPROVALS)
    expect(items).not.toContain(ADMIN_ROUTES.USERS)
    expect(items).not.toContain(ADMIN_ROUTES.ENTITLEMENTS)
    expect(items).not.toContain(ADMIN_ROUTES.TRUST_LOGS)
  })

  it('leads a developer with one emulator straight to its settings', () => {
    const items = hrefs(DEVELOPER, [EMULATOR_ID])

    expect(items).toContain(`${ADMIN_ROUTES.EMULATORS}/${EMULATOR_ID}/custom-fields`)
    expect(items).not.toContain(ADMIN_ROUTES.EMULATORS)
    expect(items).toContain(ADMIN_ROUTES.API_ACCESS_DEV)
    expect(items).not.toContain(ADMIN_ROUTES.API_ACCESS)
  })

  it('leads a developer with several emulators to the list', () => {
    expect(hrefs(DEVELOPER, [EMULATOR_ID, OTHER_EMULATOR_ID])).toContain(ADMIN_ROUTES.EMULATORS)
  })

  it('has nothing for a developer without a verified emulator', () => {
    expect(getAdminMenu(DEVELOPER, [])).toEqual([])
  })
})

describe('page rules', () => {
  it('marks the closest menu item for a page under it', () => {
    const groups = getAdminMenu(
      viewer(Role.SUPER_ADMIN, [PERMISSIONS.EDIT_GAMES, PERMISSIONS.APPROVE_GAMES]),
      [],
    )

    expect(getActiveMenuItem('/admin/games/approvals', groups)?.href).toBe(
      ADMIN_ROUTES.GAME_APPROVALS,
    )
    expect(getActiveMenuItem('/admin/games/some-id', groups)?.href).toBe(ADMIN_ROUTES.GAMES)
  })

  it('knows the rule for pages the viewer has no link to', () => {
    const page = getAdminPage('/admin/trust-logs')

    expect(page && canOpenAdminPage(page, viewer(Role.ADMIN))).toBe(false)
    expect(page && canOpenAdminPage(page, viewer(Role.SUPER_ADMIN))).toBe(true)
  })

  it.each([ADMIN_ROUTES.PERFORMANCE, ADMIN_ROUTES.PERMISSIONS])(
    'lets staff read %s by its address without a link in the menu',
    (href) => {
      const moderator = viewer(Role.MODERATOR, [PERMISSIONS.ACCESS_ADMIN_PANEL])
      const page = getAdminPage(href)

      expect(page && canOpenAdminPage(page, moderator)).toBe(true)
      expect(hrefs(moderator)).not.toContain(href)
    },
  )
})
