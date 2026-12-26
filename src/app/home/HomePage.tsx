import { Suspense } from 'react'
import { ListSkeleton } from '@/components/ui/ListSkeleton'
import { HomeGamesSkeleton } from './components/HomeGamesSkeleton'
import { HomeIntro } from './components/HomeIntro'
import { HomeRatings } from './components/HomeRatings'
import { HomeRatingsCard } from './components/HomeRatingsCard'
import { HomeSections } from './components/HomeSections'
import { HomeStart } from './components/HomeStart'

function Home() {
  return (
    <div className="page-width space-y-11 pt-5 pb-16 desk:space-y-14 desk:pt-10">
      <div className="grid grid-cols-1 items-start gap-7 desk:grid-cols-[minmax(0,1fr)_minmax(0,31.25rem)] desk:gap-14">
        <Suspense fallback={<HomeIntro />}>
          <HomeStart />
        </Suspense>
        <Suspense fallback={<HomeRatingsCard />}>
          <HomeRatings />
        </Suspense>
      </div>
      <Suspense
        fallback={
          <>
            <HomeGamesSkeleton />
            <ListSkeleton rows={6} hasCovers />
          </>
        }
      >
        <HomeSections />
      </Suspense>
    </div>
  )
}

export default Home
