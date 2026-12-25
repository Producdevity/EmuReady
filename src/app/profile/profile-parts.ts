import {
  Bell,
  Bookmark,
  Eye,
  Gamepad,
  List,
  type LucideIcon,
  Monitor,
  Shield,
  UserRound,
  UsersRound,
} from 'lucide-react'

export const PROFILE_PARTS = [
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'account', label: 'Account', icon: Shield },
  { id: 'reports', label: 'My reports', icon: List },
  { id: 'bookmarks', label: 'Saved', icon: Bookmark },
  { id: 'connections', label: 'People', icon: UsersRound },
  { id: 'devices', label: 'Devices', icon: Gamepad },
  { id: 'pc-presets', label: 'PC presets', icon: Monitor },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'privacy', label: 'Privacy', icon: Eye },
] as const satisfies readonly { id: string; label: string; icon: LucideIcon }[]

export type ProfilePartId = (typeof PROFILE_PARTS)[number]['id']
