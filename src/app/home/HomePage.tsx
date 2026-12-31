import { type ReactNode, Suspense } from 'react'
import { HomeGamesSkeleton } from './components/HomeGamesSkeleton'
import { HomeIntro } from './components/HomeIntro'
import { HomeRatings } from './components/HomeRatings'
import { HomeRatingsCard } from './components/HomeRatingsCard'
import { HomeReportsSkeleton } from './components/HomeReportsSkeleton'
import { HomeSections } from './components/HomeSections'
import { HomeStart } from './components/HomeStart'

/** One boundary: parts that share a query must hydrate together. */
function Home() {
  return (
    <Suspense
      fallback={layOut(
        <HomeIntro />,
        <HomeRatingsCard />,
        <>
          <HomeGamesSkeleton />
          <HomeReportsSkeleton />
        </>,
      )}
    >
      {layOut(<HomeStart />, <HomeRatings />, <HomeSections />)}
    </Suspense>
  )
}

function layOut(start: ReactNode, ratings: ReactNode, sections: ReactNode) {
  return (
    <div className="page-width space-y-11 pt-5 pb-16 desk:space-y-14 desk:pt-10">
      <div className="grid grid-cols-1 gap-x-14 gap-y-7 desk:grid-cols-[minmax(0,1fr)_minmax(0,31.25rem)] desk:gap-y-8">
        {start}
        {ratings}
      </div>
      {sections}
    </div>
  )
}

export default Home
