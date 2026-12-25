import {
  Bell,
  Bookmark,
  Eye,
  Gamepad,
  List,
  type LucideIcon,
  Shield,
  UserRound,
  UsersRound,
} from 'lucide-react'

export const PROFILE_GROUPS = [
  {
    heading: 'My page',
    parts: [
      { id: 'profile', label: 'Profile', icon: UserRound },
      { id: 'reports', label: 'My reports', icon: List },
      { id: 'bookmarks', label: 'Saved', icon: Bookmark },
      { id: 'connections', label: 'People', icon: UsersRound },
    ],
  },
  {
    heading: 'Hardware',
    parts: [{ id: 'devices', label: 'Devices and PCs', icon: Gamepad }],
  },
  {
    heading: 'Settings',
    parts: [
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'privacy', label: 'Privacy', icon: Eye },
      { id: 'account', label: 'Account', icon: Shield },
    ],
  },
] as const satisfies readonly {
  heading: string
  parts: readonly { id: string; label: string; icon: LucideIcon }[]
}[]

type ProfilePart = (typeof PROFILE_GROUPS)[number]['parts'][number]
export type ProfilePartId = ProfilePart['id']

/** Addresses of parts that moved into another part. */
const MOVED_PARTS: Record<string, ProfilePartId> = { 'pc-presets': 'devices' }

export function findProfilePart(tab: string | null): ProfilePart | undefined {
  const id = tab && (MOVED_PARTS[tab] ?? tab)
  return PROFILE_GROUPS.flatMap<ProfilePart>((group) => group.parts).find((part) => part.id === id)
}
