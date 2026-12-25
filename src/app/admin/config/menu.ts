import {
  BadgeCheck,
  Ban,
  Check,
  CloudDownload,
  Code2,
  Cpu,
  Eye,
  FileKey,
  FileText,
  Flag,
  Gamepad2,
  Gauge,
  Gift,
  Joystick,
  KeyRound,
  LayoutList,
  ListChecks,
  type LucideIcon,
  Medal,
  Microchip,
  Monitor,
  PcCase,
  ScanSearch,
  ScrollText,
  SlidersHorizontal,
  Smartphone,
  Tag,
  TrendingUp,
  Users,
} from 'lucide-react'
import { type RouterOutput } from '@/types/trpc'
import {
  hasPermission,
  type PermissionKey,
  PERMISSIONS,
  roleIncludesRole,
} from '@/utils/permission-system'
import { Role } from '@orm'
import { ADMIN_ROUTES } from './routes'

export type AdminViewer = Pick<
  NonNullable<RouterOutput['users']['me']>,
  'id' | 'role' | 'permissions'
>

export type AdminCountKey = 'handheldApprovals' | 'pcApprovals' | 'gameApprovals' | 'flags'

/** What the queries of the page ask for on the server. */
type Access = { role: Role } | { permission: PermissionKey }

export interface AdminMenuItem {
  href: string
  label: string
  icon: LucideIcon
  access: Access
  countKey?: AdminCountKey
  /** Who can read the page at its address without a link in the menu. */
  readAccess?: Access
  /** Where people go who have no access, but have a page of their own for this. */
  insteadHref?: string
}

export interface AdminMenuGroup {
  label: string
  items: AdminMenuItem[]
}

const HANDHELD_APPROVALS: AdminMenuItem = {
  href: ADMIN_ROUTES.LISTING_APPROVALS,
  label: 'Handheld approvals',
  icon: Check,
  access: { role: Role.DEVELOPER },
  countKey: 'handheldApprovals',
}
const PC_APPROVALS: AdminMenuItem = {
  href: ADMIN_ROUTES.PC_LISTING_APPROVALS,
  label: 'PC approvals',
  icon: Monitor,
  access: { role: Role.DEVELOPER },
  countKey: 'pcApprovals',
}
const EMULATORS: AdminMenuItem = {
  href: ADMIN_ROUTES.EMULATORS,
  label: 'Emulators',
  icon: Joystick,
  access: { permission: PERMISSIONS.MANAGE_EMULATORS },
}
const TITLE_ID_TOOLS: AdminMenuItem = {
  href: ADMIN_ROUTES.TITLE_ID_TOOLS,
  label: 'Title ID tools',
  icon: ScanSearch,
  access: { role: Role.DEVELOPER },
}
const DEVELOPER_API_ACCESS: AdminMenuItem = {
  href: ADMIN_ROUTES.API_ACCESS_DEV,
  label: 'API access',
  icon: Code2,
  access: { role: Role.DEVELOPER },
}

const STAFF_GROUPS: AdminMenuGroup[] = [
  {
    label: 'Review',
    items: [
      HANDHELD_APPROVALS,
      PC_APPROVALS,
      {
        href: ADMIN_ROUTES.GAME_APPROVALS,
        label: 'Game approvals',
        icon: Gamepad2,
        access: { permission: PERMISSIONS.APPROVE_GAMES },
        countKey: 'gameApprovals',
      },
      {
        href: ADMIN_ROUTES.REPORTS,
        label: 'Flagged reports',
        icon: Flag,
        access: { permission: PERMISSIONS.VIEW_USER_BANS },
        countKey: 'flags',
      },
    ],
  },
  {
    label: 'Reports',
    items: [
      {
        href: ADMIN_ROUTES.MANAGE_LISTINGS,
        label: 'Handheld Reports',
        icon: LayoutList,
        access: { permission: PERMISSIONS.APPROVE_LISTINGS },
      },
      {
        href: ADMIN_ROUTES.MANAGE_PC_LISTINGS,
        label: 'PC Reports',
        icon: LayoutList,
        access: { permission: PERMISSIONS.APPROVE_LISTINGS },
      },
      {
        href: ADMIN_ROUTES.PROCESSED_LISTINGS,
        label: 'Processed reports',
        icon: ListChecks,
        access: { role: Role.SUPER_ADMIN },
      },
    ],
  },
  {
    label: 'People',
    items: [
      {
        href: ADMIN_ROUTES.USERS,
        label: 'Users',
        icon: Users,
        access: { permission: PERMISSIONS.VIEW_USER_BANS },
      },
      {
        href: ADMIN_ROUTES.USER_BANS,
        label: 'Bans',
        icon: Ban,
        access: { permission: PERMISSIONS.VIEW_USER_BANS },
      },
      {
        href: ADMIN_ROUTES.VOTE_INVESTIGATION,
        label: 'Vote investigation',
        icon: Eye,
        access: { permission: PERMISSIONS.MANAGE_USER_BANS },
      },
      {
        href: ADMIN_ROUTES.VERIFIED_DEVELOPERS,
        label: 'Verified developers',
        icon: BadgeCheck,
        access: { permission: PERMISSIONS.MANAGE_EMULATOR_VERIFIED_DEVELOPERS },
      },
      {
        href: ADMIN_ROUTES.BADGES,
        label: 'Badges',
        icon: Medal,
        access: { permission: PERMISSIONS.MANAGE_BADGES },
      },
      {
        href: ADMIN_ROUTES.ENTITLEMENTS,
        label: 'Entitlements',
        icon: Gift,
        access: { role: Role.ADMIN },
      },
    ],
  },
  {
    label: 'Catalog',
    items: [
      {
        href: ADMIN_ROUTES.GAMES,
        label: 'Games',
        icon: Gamepad2,
        access: { permission: PERMISSIONS.EDIT_GAMES },
      },
      {
        href: ADMIN_ROUTES.SYSTEMS,
        label: 'Systems',
        icon: Monitor,
        access: { permission: PERMISSIONS.MANAGE_SYSTEMS },
      },
      {
        href: ADMIN_ROUTES.BRANDS,
        label: 'Brands',
        icon: Tag,
        access: { permission: PERMISSIONS.MANAGE_DEVICES },
      },
      {
        href: ADMIN_ROUTES.DEVICES,
        label: 'Devices',
        icon: Smartphone,
        access: { permission: PERMISSIONS.MANAGE_DEVICES },
      },
      {
        href: ADMIN_ROUTES.SOCS,
        label: 'Chips',
        icon: Microchip,
        access: { permission: PERMISSIONS.MANAGE_DEVICES },
      },
      {
        href: ADMIN_ROUTES.CPUS,
        label: 'CPUs',
        icon: Cpu,
        access: { permission: PERMISSIONS.MANAGE_DEVICES },
      },
      {
        href: ADMIN_ROUTES.GPUS,
        label: 'GPUs',
        icon: PcCase,
        access: { permission: PERMISSIONS.MANAGE_DEVICES },
      },
      EMULATORS,
      {
        href: ADMIN_ROUTES.PERFORMANCE,
        label: 'Ratings',
        icon: Gauge,
        access: { permission: PERMISSIONS.MANAGE_SYSTEMS },
        readAccess: { permission: PERMISSIONS.ACCESS_ADMIN_PANEL },
      },
      {
        href: ADMIN_ROUTES.FIELD_TEMPLATES,
        label: 'Field templates',
        icon: SlidersHorizontal,
        access: { role: Role.ADMIN },
      },
    ],
  },
  {
    label: 'System',
    items: [
      {
        href: ADMIN_ROUTES.ANDROID_RELEASES,
        label: 'Android releases',
        icon: CloudDownload,
        access: { role: Role.ADMIN },
      },
      {
        href: ADMIN_ROUTES.API_ACCESS,
        label: 'API access',
        icon: Code2,
        access: { role: Role.ADMIN },
        insteadHref: ADMIN_ROUTES.API_ACCESS_DEV,
      },
      TITLE_ID_TOOLS,
      {
        href: ADMIN_ROUTES.PERMISSIONS,
        label: 'Permissions',
        icon: KeyRound,
        access: { permission: PERMISSIONS.MANAGE_PERMISSIONS },
        readAccess: { permission: PERMISSIONS.ACCESS_ADMIN_PANEL },
      },
      {
        href: ADMIN_ROUTES.AUDIT_LOGS,
        label: 'Audit log',
        icon: ScrollText,
        access: { permission: PERMISSIONS.VIEW_LOGS },
      },
      {
        href: ADMIN_ROUTES.PERMISSION_LOGS,
        label: 'Permission log',
        icon: FileKey,
        access: { permission: PERMISSIONS.VIEW_PERMISSION_LOGS },
      },
      {
        href: ADMIN_ROUTES.TRUST_LOGS,
        label: 'Trust log',
        icon: TrendingUp,
        access: { role: Role.SUPER_ADMIN },
      },
    ],
  },
]

/** Pages that stand outside the menu of the staff. */
const OTHER_PAGES: AdminMenuItem[] = [
  DEVELOPER_API_ACCESS,
  {
    href: ADMIN_ROUTES.PC_PROCESSED_LISTINGS,
    label: 'Processed reports',
    icon: FileText,
    access: { role: Role.SUPER_ADMIN },
  },
]

const ALL_PAGES = [...STAFF_GROUPS.flatMap((group) => group.items), ...OTHER_PAGES]

function meets(access: Access, viewer: AdminViewer) {
  return 'role' in access
    ? roleIncludesRole(viewer.role, access.role)
    : hasPermission(viewer.permissions, access.permission)
}

export function canOpenAdminPage(
  item: Pick<AdminMenuItem, 'access' | 'readAccess'>,
  viewer: AdminViewer,
) {
  return meets(item.access, viewer) || Boolean(item.readAccess && meets(item.readAccess, viewer))
}

function getDeveloperGroups(emulatorIds: readonly string[]): AdminMenuGroup[] {
  const [firstEmulatorId, ...otherEmulatorIds] = emulatorIds
  if (!firstEmulatorId) return []

  const emulators: AdminMenuItem =
    otherEmulatorIds.length > 0
      ? EMULATORS
      : {
          ...EMULATORS,
          href: `${ADMIN_ROUTES.EMULATORS}/${firstEmulatorId}/custom-fields`,
          label: 'Emulator settings',
          access: { permission: PERMISSIONS.MANAGE_CUSTOM_FIELDS },
        }

  return [
    { label: 'My emulators', items: [HANDHELD_APPROVALS, PC_APPROVALS, emulators] },
    { label: 'Tools', items: [TITLE_ID_TOOLS, DEVELOPER_API_ACCESS] },
  ]
}

export function getAdminMenu(
  viewer: AdminViewer,
  verifiedEmulatorIds: readonly string[],
): AdminMenuGroup[] {
  const groups =
    viewer.role === Role.DEVELOPER ? getDeveloperGroups(verifiedEmulatorIds) : STAFF_GROUPS

  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => meets(item.access, viewer)),
    }))
    .filter((group) => group.items.length > 0)
}

function isUnder(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function closestTo(pathname: string, items: readonly AdminMenuItem[]) {
  return items
    .filter((item) => isUnder(pathname, item.href))
    .toSorted((a, b) => b.href.length - a.href.length)[0]
}

/** The menu item to mark for an address, which may be a page under it. */
export function getActiveMenuItem(pathname: string, groups: readonly AdminMenuGroup[]) {
  return closestTo(
    pathname,
    groups.flatMap((group) => group.items),
  )
}

/** The rule for an address, also for pages the viewer has no link to. */
export function getAdminPage(pathname: string) {
  return closestTo(pathname, ALL_PAGES)
}
