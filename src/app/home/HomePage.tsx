import { Suspense } from 'react'
import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import { HomeAndroidApp } from './components/HomeAndroidApp'
import { HomeContributors } from './components/HomeContributors'
import { HomeDevice } from './components/HomeDevice'
import { HomeDevices } from './components/HomeDevices'
import { HomeDeviceSkeleton } from './components/HomeDeviceSkeleton'
import { HomeEmulators } from './components/HomeEmulators'
import { HomeGames } from './components/HomeGames'
import { HomeGamesSkeleton } from './components/HomeGamesSkeleton'
import { HomeHero } from './components/HomeHero'
import { HomeNewestReports } from './components/HomeNewestReports'

function Home() {
  return (
    <div className="page-width space-y-11 pt-6 pb-8 desk:space-y-14 desk:pt-13">
      <div className="grid items-center gap-7 desk:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] desk:gap-12">
        <HomeHero />
        <Suspense fallback={<HomeDeviceSkeleton />}>
          <HomeDevice />
        </Suspense>
      </div>
      <Suspense fallback={<HomeGamesSkeleton />}>
        <HomeGames />
      </Suspense>
      <CommunitySupportBanner variant="home" />
      <div className="grid items-start gap-11 desk:grid-cols-2">
        <HomeNewestReports />
        <HomeDevices />
      </div>
      <HomeEmulators />
      <div className="grid items-start gap-11 desk:grid-cols-2">
        <HomeContributors />
        <HomeAndroidApp />
      </div>
    </div>
  )
}

export default Home
