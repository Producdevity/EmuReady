'use client'

import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import {
  HomeAppFeatured,
  HomeCommunityMvp,
  HomeFeaturedContent,
  HomeHero,
  HomePopularEmulators,
  HomeStatistics,
  HomeTrendingDevices,
  HomeJoinTheCommunity,
} from './components'

function Home() {
  return (
    <div className="container mx-auto px-4 pb-8">
      <HomeHero />

      <CommunitySupportBanner variant="home" />

      <HomeTrendingDevices />

      <HomeStatistics />

      <HomeCommunityMvp />

      <HomePopularEmulators />

      <HomeAppFeatured />

      <HomeFeaturedContent />

      <HomeJoinTheCommunity />
    </div>
  )
}

export default Home
