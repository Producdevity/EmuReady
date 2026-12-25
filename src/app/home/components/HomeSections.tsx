'use client'

import { useHomeDevice } from '@/app/home/useHomeDevice'
import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import { HomeAndroidApp } from './HomeAndroidApp'
import { HomeContributors } from './HomeContributors'
import { HomeDevices } from './HomeDevices'
import { HomeEmulators } from './HomeEmulators'
import { HomeFollowedGames } from './HomeFollowedGames'
import { HomeGames } from './HomeGames'
import { HomeNewestReports } from './HomeNewestReports'

const columnsClassName =
  'grid grid-cols-1 items-start gap-11 *:only:col-span-full desk:grid-cols-[minmax(0,2.09fr)_minmax(0,1fr)]'

/** What is new on the viewer's own device comes first. */
export function HomeSections() {
  const { isOwnDevice } = useHomeDevice()

  return (
    <>
      {isOwnDevice && (
        <div className={columnsClassName}>
          <HomeNewestReports />
          <HomeFollowedGames />
        </div>
      )}
      <div className="space-y-5.5 empty:hidden">
        <HomeGames />
        <CommunitySupportBanner variant="home" />
      </div>
      {!isOwnDevice && (
        <div className={columnsClassName}>
          <HomeNewestReports />
          <div className="space-y-11">
            <HomeFollowedGames />
            <HomeDevices />
          </div>
        </div>
      )}
      <HomeEmulators />
      <div className={columnsClassName}>
        {isOwnDevice ? <HomeDevices /> : <HomeContributors />}
        <div className="space-y-11">
          {isOwnDevice && <HomeContributors />}
          <HomeAndroidApp />
        </div>
      </div>
    </>
  )
}
