'use client'

import { useEffect, useRef, useState } from 'react'
import { useHomeDevice } from '@/app/home/useHomeDevice'
import { PageSearch } from '@/components/header/PageSearch'
import { MyDevicesDialog } from '@/features/reports/browse/client/my-devices/MyDevicesDialog'
import { type MyDevice } from '@/hooks/useMyDevices'
import { HomeDevicePicker } from './HomeDevicePicker'
import { HomeDeviceTitle } from './HomeDeviceTitle'
import { HomeIntro } from './HomeIntro'

export function HomeStart() {
  const { device, myDevices, isPending, showChosen } = useHomeDevice()
  const [isEditing, setIsEditing] = useState(false)
  const addedId = useRef<string>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // The pressed tile is gone once its device is shown.
  useEffect(() => {
    if (!addedId.current || device?.id !== addedId.current) return
    buttonRef.current?.focus()
    addedId.current = null
  }, [device?.id])

  async function add(added: MyDevice) {
    addedId.current = added.id
    if (myDevices.devices.some((own) => own.id === added.id)) myDevices.chooseDevice(added.id)
    else await myDevices.add(added, { isChosen: true })
    showChosen()
  }

  return (
    <div className="space-y-5 desk:space-y-6">
      {device ? (
        <HomeDeviceTitle
          device={device}
          ownDevices={myDevices.devices}
          buttonRef={buttonRef}
          onChoose={(deviceId) => {
            myDevices.chooseDevice(deviceId)
            showChosen()
          }}
          onEdit={() => setIsEditing(true)}
        />
      ) : (
        <>
          <HomeIntro />
          <HomeDevicePicker
            myDevices={myDevices}
            isDisabled={isPending || myDevices.isPending}
            moreRef={buttonRef}
            onAdd={(added) => void add(added).catch(() => undefined)}
            onMore={() => setIsEditing(true)}
          />
        </>
      )}
      <PageSearch
        location="home"
        inputClassName="h-13.5 rounded-[1.25rem] text-base desk:h-15 desk:text-lg"
      />
      <MyDevicesDialog
        myDevices={myDevices}
        open={isEditing}
        onClose={(devices) => {
          setIsEditing(false)
          if (devices.length > 0) showChosen()
        }}
        returnFocusRef={buttonRef}
      />
    </div>
  )
}
