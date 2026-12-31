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
  const isAdding = useRef(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // The pressed tile is gone once its device is shown.
  useEffect(() => {
    if (!isAdding.current || !device?.id) return
    buttonRef.current?.focus()
    isAdding.current = false
  }, [device?.id])

  async function add(added: MyDevice) {
    const { devices, chooseDevice, save } = myDevices
    isAdding.current = true
    if (devices.some((own) => own.id === added.id)) chooseDevice(added.id)
    else await save([...devices, added], added.id)
    showChosen()
  }

  return (
    <>
      <div className="flex flex-col justify-between gap-5 desk:gap-6">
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
          <HomeIntro />
        )}
        <PageSearch
          location="home"
          inputClassName="h-13.5 rounded-[1.25rem] text-base desk:h-15 desk:text-lg"
        />
      </div>
      {!device && (
        <HomeDevicePicker
          myDevices={myDevices}
          isDisabled={isPending || myDevices.isPending || myDevices.isSaving}
          moreRef={buttonRef}
          onAdd={(added) => {
            add(added).catch(() => {
              isAdding.current = false
            })
          }}
          onMore={() => setIsEditing(true)}
        />
      )}
      <MyDevicesDialog
        myDevices={myDevices}
        open={isEditing}
        onClose={(devices) => {
          setIsEditing(false)
          if (devices.length > 0) showChosen()
        }}
        returnFocusRef={buttonRef}
      />
    </>
  )
}
