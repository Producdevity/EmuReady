import { Suspense } from 'react'
import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import { ListSkeleton } from '@/components/ui/ListSkeleton'
import { HomeAndroidApp } from './components/HomeAndroidApp'
import { HomeContributors } from './components/HomeContributors'
import { HomeDevices } from './components/HomeDevices'
import { HomeEmulators } from './components/HomeEmulators'
import { HomeFollowedGames } from './components/HomeFollowedGames'
import { HomeGames } from './components/HomeGames'
import { HomeGamesSkeleton } from './components/HomeGamesSkeleton'
import { HomeIntro } from './components/HomeIntro'
import { HomeNewestReports } from './components/HomeNewestReports'
import { HomeRatings } from './components/HomeRatings'
import { HomeRatingsSkeleton } from './components/HomeRatingsSkeleton'
import { HomeStart } from './components/HomeStart'

function Home() {
  return (
    <div className="page-width space-y-11 pt-5 pb-16 desk:space-y-14 desk:pt-13">
      <div className="grid items-start gap-7 desk:grid-cols-[minmax(0,1fr)_minmax(0,28.25rem)] desk:gap-12">
        <Suspense fallback={<HomeIntro />}>
          <HomeStart />
        </Suspense>
        <Suspense fallback={<HomeRatingsSkeleton />}>
          <HomeRatings />
        </Suspense>
      </div>
      <Suspense fallback={<HomeGamesSkeleton />}>
        <HomeGames />
      </Suspense>
      <CommunitySupportBanner variant="home" />
      <div className="grid grid-cols-1 items-start gap-11 desk:grid-cols-2">
        <Suspense fallback={<ListSkeleton rows={6} />}>
          <HomeNewestReports />
        </Suspense>
        <HomeFollowedGames />
        <HomeDevices />
        <HomeContributors />
        <HomeAndroidApp />
      </div>
      <HomeEmulators />
    </div>
  )
}

export default Home
