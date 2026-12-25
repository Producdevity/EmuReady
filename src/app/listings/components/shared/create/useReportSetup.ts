'use client'

import { useState } from 'react'
import { useWatch } from 'react-hook-form'
import {
  DRIVER_VERSION_FIELD_NAME,
  EMULATOR_VERSION_FIELD_NAME,
  VERSION_FIELD_NAMES,
} from '@/constants/customFields'
import { PC_OS_LABELS } from '@/data/pc-os'
import { osName } from '@/features/reports/game-reports/shared/game-report-hardware'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { formatCustomFieldValue } from '@/utils/format-custom-field-value'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { isSameHardware } from './pc-hardware'
import { type useReportCreate } from './useReportCreate'

type Report = Pick<
  ReturnType<typeof useReportCreate>,
  'form' | 'target' | 'settings' | 'lastReport' | 'device' | 'pcParts'
>

/** The hardware, the emulator and its versions stay one line while they are those of the last report. */
export function useReportSetup(report: Report) {
  const { form, target, settings, lastReport, device, pcParts } = report
  const [isOpen, setIsOpen] = useState(false)
  const answers = useWatch({ control: form.control, name: 'customFieldValues' }) ?? []
  const [cpuId, gpuId, memorySize, os, osVersion] = useWatch({
    control: form.control,
    name: ['cpuId', 'gpuId', 'memorySize', 'os', 'osVersion'],
  })
  const open = () => setIsOpen(true)
  const { hardware } = lastReport ?? {}

  const isLastHardware =
    hardware?.kind === 'pc'
      ? isSameHardware(hardware.values, { cpuId, gpuId, memorySize, os, osVersion })
      : hardware !== undefined && hardware.device.id === device?.id
  if (
    isOpen ||
    !lastReport ||
    !hardware ||
    !isLastHardware ||
    lastReport.emulator.id !== target.emulator?.id
  ) {
    return { summary: null, open }
  }

  const versions = VERSION_FIELD_NAMES.map((name) => {
    const index = settings.fields.findIndex((field) => field.name === name)
    if (index === -1) return { name, text: null, isLast: true }

    const field = settings.fields[index]
    const value = answers[index]?.value
    const lastValue = lastReport.answers.find(
      (answer) => answer.customFieldDefinitionId === field.id,
    )?.value
    const isEmpty = isCustomFieldValueEmpty(value)
    return {
      name,
      text: isEmpty ? null : formatCustomFieldValue({ value, customFieldDefinition: field }),
      isLast: isEmpty
        ? !field.isRequired && isCustomFieldValueEmpty(lastValue)
        : value === lastValue,
    }
  })
  if (versions.some((version) => !version.isLast)) return { summary: null, open }

  const getText = (name: string) => versions.find((version) => version.name === name)?.text
  const emulatorName = [target.emulator.name, getText(EMULATOR_VERSION_FIELD_NAME)]
    .filter(Boolean)
    .join(' ')
  const hardwareName =
    hardware.kind === 'handheld'
      ? brandedName(hardware.device)
      : (pcParts.gpu?.name ?? graphicsLabel(null))
  const details = [
    ...(hardware.kind === 'pc'
      ? [
          pcParts.cpu?.name,
          `${hardware.values.memorySize} GB memory`,
          osName(PC_OS_LABELS[hardware.values.os], hardware.values.osVersion),
        ]
      : []),
    getText(DRIVER_VERSION_FIELD_NAME),
  ]

  return {
    summary: {
      title: `${hardwareName}, ${emulatorName}`,
      detail: details.filter(Boolean).join(', '),
      reportDate: lastReport.createdAt,
    },
    open,
  }
}
