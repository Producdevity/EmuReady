import { type NotificationItem } from '@/app/notifications/notification'
import { Avatar, Cover } from '@/components/ui'
import { getGameCoverUrl } from '@/utils/images/getGameCoverUrl'
import { NotificationIcon } from './NotificationIcon'

interface Props {
  notification: NotificationItem
}

/** The person for a comment, otherwise the game or an icon for the kind of notification. */
export function NotificationLead(props: Props) {
  const { type, category, details } = props.notification

  if (details.comment) {
    return <Avatar name={details.actor?.name} src={details.actor?.profileImage} />
  }
  if (details.game && !details.reason) {
    return (
      <Cover
        title={details.game.title}
        src={getGameCoverUrl(details.game)}
        size="sm"
        className="w-10.5"
      />
    )
  }
  return <NotificationIcon type={type} category={category} />
}
