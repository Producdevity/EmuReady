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

export function HomeSections() {
  const { device } = useHomeDevice()
  const reports = (
    <div className="grid grid-cols-1 items-start gap-11 *:only:col-span-full desk:grid-cols-[minmax(0,2.09fr)_minmax(0,1fr)]">
      <HomeNewestReports />
      <HomeFollowedGames />
    </div>
  )

  return (
    <>
      {device && reports}
      <div className="space-y-5.5 empty:hidden">
        <HomeGames />
        <CommunitySupportBanner variant="home" />
      </div>
      {!device && reports}
      <HomeEmulators />
      <div className="grid grid-cols-1 items-start gap-11 desk:grid-cols-2 desk:gap-10">
        <HomeDevices />
        <HomeContributors />
      </div>
      <HomeAndroidApp />
    </>
  )
}
