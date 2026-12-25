import { EditReportButton } from '@/app/listings/components/shared/edit/EditReportButton'
import { type ProfilePartId } from '@/app/profile/profile-parts'
import { ReportHistory } from '@/features/reports/history/client/ReportHistory'
import { type RouterOutput } from '@/types/trpc'
import { AccountSettings } from './AccountSettings'
import { DeviceSettings } from './DeviceSettings'
import { NotificationSettings } from './NotificationSettings'
import { People } from './People'
import { PrivacySettings } from './PrivacySettings'
import { ProfileForm } from './ProfileForm'
import { SavedReports } from './SavedReports'

interface Props {
  id: ProfilePartId
  profile: RouterOutput['users']['getProfile']
}

export function ProfilePart(props: Props) {
  switch (props.id) {
    case 'profile':
      return <ProfileForm profile={props.profile} />
    case 'account':
      return <AccountSettings />
    case 'reports':
      return (
        <ReportHistory
          renderEdit={({ type, id, onSaved }) => (
            <EditReportButton reportType={type} reportId={id} onSuccess={onSaved} />
          )}
        />
      )
    case 'bookmarks':
      return <SavedReports userId={props.profile.id} />
    case 'connections':
      return <People userId={props.profile.id} />
    case 'devices':
      return <DeviceSettings />
    case 'notifications':
      return <NotificationSettings userId={props.profile.id} />
    case 'privacy':
      return <PrivacySettings userId={props.profile.id} />
  }
}
