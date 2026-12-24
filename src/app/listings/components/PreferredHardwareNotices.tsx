'use client'

import { motion } from 'framer-motion'
import { Settings2, User } from 'lucide-react'
import Link from 'next/link'
import { type usePreferredHardwareFilters } from '@/app/listings/hooks/usePreferredHardwareFilters'
import { Button } from '@/components/ui'
import { cn } from '@/lib/utils'

interface Props {
  defaultToUserDevices: boolean
  defaultToUserSocs: boolean
  deviceIds: string[]
  socIds: string[]
  preferred: ReturnType<typeof usePreferredHardwareFilters>
  onShowAllDevices: () => void
  onShowAllSocs: () => void
  onUseDevicePreferences: () => void
  onUseSocPreferences: () => void
}

export default function PreferredHardwareNotices(props: Props) {
  const preferred = props.preferred

  return (
    <div className="mt-6 space-y-6">
      {preferred.shouldUseUserDeviceFilter && (
        <ActiveNotice
          tone="blue"
          title="Filtered by your devices"
          description={`Showing results for ${preferred.userDeviceIds.length} of your preferred devices`}
          manageLabel="Manage devices"
          showAllLabel="Show all devices"
          onShowAll={props.onShowAllDevices}
        />
      )}
      {!preferred.shouldUseUserDeviceFilter &&
        props.defaultToUserDevices &&
        preferred.userDeviceIds.length > 0 &&
        props.deviceIds.length === 0 && (
          <AvailableNotice
            tone="blue"
            title={
              preferred.userDeviceFilterDisabled
                ? 'Your device preferences (disabled)'
                : 'Your device preferences available'
            }
            description={
              preferred.userDeviceFilterDisabled
                ? `You chose to see all devices. Click to filter by your ${preferred.userDeviceIds.length} preferred devices instead.`
                : `You have ${preferred.userDeviceIds.length} preferred devices. Enable filtering to show only reports for your devices.`
            }
            actionLabel={
              preferred.userDeviceFilterDisabled
                ? 'Filter by my devices'
                : 'Use my device preferences'
            }
            onAction={props.onUseDevicePreferences}
          />
        )}
      {preferred.shouldUseUserSocFilter && (
        <ActiveNotice
          tone="purple"
          title="Filtered by your SoCs"
          description={`Showing results for ${preferred.userSocIds.length} of your preferred SoCs`}
          manageLabel="Manage SoCs"
          showAllLabel="Show all SoCs"
          onShowAll={props.onShowAllSocs}
        />
      )}
      {!preferred.shouldUseUserSocFilter &&
        props.defaultToUserSocs &&
        preferred.userSocIds.length > 0 &&
        props.socIds.length === 0 && (
          <AvailableNotice
            tone="purple"
            title={
              preferred.userSocFilterDisabled
                ? 'Your SoC preferences (disabled)'
                : 'Your SoC preferences available'
            }
            description={
              preferred.userSocFilterDisabled
                ? `You chose to see all SoCs. Click to filter by your ${preferred.userSocIds.length} preferred SoCs instead.`
                : `You have ${preferred.userSocIds.length} preferred SoCs. Enable filtering to show only reports for your SoCs.`
            }
            actionLabel={
              preferred.userSocFilterDisabled ? 'Filter by my SoCs' : 'Use my SoC preferences'
            }
            onAction={props.onUseSocPreferences}
          />
        )}
    </div>
  )
}

const TONES = {
  blue: {
    active:
      'from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-blue-200 dark:border-blue-800',
    icon: 'text-blue-600 dark:text-blue-400',
    title: 'text-blue-900 dark:text-blue-100',
    text: 'text-blue-700 dark:text-blue-300',
    link: 'bg-blue-600 hover:bg-blue-700',
    available: 'to-blue-50 dark:to-blue-900/10',
  },
  purple: {
    active:
      'from-purple-50 to-violet-50 dark:from-purple-900/20 dark:to-violet-900/20 border-purple-200 dark:border-purple-800',
    icon: 'text-purple-600 dark:text-purple-400',
    title: 'text-purple-900 dark:text-purple-100',
    text: 'text-purple-700 dark:text-purple-300',
    link: 'bg-purple-600 hover:bg-purple-700',
    available: 'to-purple-50 dark:to-purple-900/10',
  },
} as const

interface ActiveNoticeProps {
  tone: keyof typeof TONES
  title: string
  description: string
  manageLabel: string
  showAllLabel: string
  onShowAll: () => void
}

function ActiveNotice(props: ActiveNoticeProps) {
  const tone = TONES[props.tone]

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('bg-gradient-to-r rounded-xl p-4 border', tone.active)}
    >
      <div className="flex items-center gap-3 mb-2">
        <User className={cn('w-4 h-4', tone.icon)} />
        <span className={cn('text-sm font-medium', tone.title)}>{props.title}</span>
      </div>
      <p className={cn('text-xs mb-3', tone.text)}>{props.description}</p>
      <div className="flex gap-2">
        <Link
          href="/profile?tab=devices"
          className={cn(
            'inline-flex items-center gap-1 text-xs text-white px-3 py-1.5 rounded-lg transition-colors font-medium',
            tone.link,
          )}
        >
          <Settings2 className="w-3 h-3" />
          {props.manageLabel}
        </Link>
        <Button variant="outline" size="sm" onClick={props.onShowAll} className="text-xs h-7 px-2">
          {props.showAllLabel}
        </Button>
      </div>
    </motion.div>
  )
}

interface AvailableNoticeProps {
  tone: keyof typeof TONES
  title: string
  description: string
  actionLabel: string
  onAction: () => void
}

function AvailableNotice(props: AvailableNoticeProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'bg-gradient-to-r from-gray-50 dark:from-gray-800/50 rounded-xl p-4 border border-gray-200 dark:border-gray-700',
        TONES[props.tone].available,
      )}
    >
      <div className="flex items-center gap-3 mb-2">
        <User className="w-4 h-4 text-gray-500 dark:text-gray-400" />
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{props.title}</span>
      </div>
      <p className="text-xs text-gray-600 dark:text-gray-400 mb-3">{props.description}</p>
      <Button variant="outline" size="sm" onClick={props.onAction} className="text-xs h-7 px-3">
        {props.actionLabel}
      </Button>
    </motion.div>
  )
}
