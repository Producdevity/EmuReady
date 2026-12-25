'use client'

import { useHomeDevice } from '@/app/home/useHomeDevice'
import { SiteSearchField } from '@/features/games/search/client/SiteSearchField'
import { HomeDevicePicker } from './HomeDevicePicker'
import { HomeIntro } from './HomeIntro'
import { HomeOwnDevice } from './HomeOwnDevice'

export function HomeStart() {
  const home = useHomeDevice()

  return (
    <div className="space-y-5 desk:space-y-6">
      {home.isOwnDevice && home.device ? (
        <HomeOwnDevice device={home.device} ownDevices={home.ownDevices} onChoose={home.choose} />
      ) : (
        <>
          <HomeIntro />
          <HomeDevicePicker
            device={home.device}
            ownDevice={home.ownDevices[0]}
            isPending={home.isPending}
            onChoose={home.choose}
          />
        </>
      )}
      <SiteSearchField
        location="home"
        results="floating"
        inputClassName="h-13.5 rounded-[1.25rem] text-base desk:h-15 desk:text-lg"
      />
    </div>
  )
}
