import {
  Check,
  Flag,
  Gamepad2,
  type LucideIcon,
  Megaphone,
  MessageSquare,
  Monitor,
  Shield,
  ThumbsDown,
  ThumbsUp,
  User,
  X,
} from 'lucide-react'
import { NotificationCategory, NotificationType } from '@orm'

const ICON_BY_TYPE: Partial<Record<NotificationType, LucideIcon>> = {
  [NotificationType.LISTING_VOTE_UP]: ThumbsUp,
  [NotificationType.LISTING_VOTE_DOWN]: ThumbsDown,
  [NotificationType.COMMENT_UPVOTED]: ThumbsUp,
  [NotificationType.COMMENT_DOWNVOTED]: ThumbsDown,
  [NotificationType.FOLLOWED_GAME_NEW_PC_LISTING]: Monitor,
  [NotificationType.LISTING_APPROVED]: Check,
  [NotificationType.LISTING_DEVELOPER_VERIFIED]: Check,
  [NotificationType.LISTING_REJECTED]: X,
  [NotificationType.LISTING_DELETED]: X,
  [NotificationType.REPORT_CREATED]: Flag,
  [NotificationType.REPORT_STATUS_CHANGED]: Flag,
}

const ICON_BY_CATEGORY: Record<NotificationCategory, LucideIcon> = {
  [NotificationCategory.ENGAGEMENT]: MessageSquare,
  [NotificationCategory.CONTENT]: Gamepad2,
  [NotificationCategory.SYSTEM]: Megaphone,
  [NotificationCategory.MODERATION]: Shield,
  [NotificationCategory.SOCIAL]: User,
}

interface Props {
  type: NotificationType
  category: NotificationCategory
}

export function NotificationIcon(props: Props) {
  const Icon = ICON_BY_TYPE[props.type] ?? ICON_BY_CATEGORY[props.category]

  return (
    <span className="grid size-10.5 shrink-0 place-items-center rounded-lg bg-well text-soft shadow-sunken">
      <Icon aria-hidden className="size-4.5" />
    </span>
  )
}
