import { type SelectOption } from '@/components/ui/form/combobox/types'

export type Option = { id: string; name: string; badgeName?: string }

export function systemOptions(systems: { id: string; name: string }[]): Option[] {
  return systems.map((s) => ({ id: s.id, name: s.name }))
}

interface Emulator {
  id: string
  name: string
  logo: string | null
}

export function toEmulatorOption(emulator: Emulator): SelectOption {
  return {
    id: emulator.id,
    name: emulator.name,
    picture: { kind: 'logo', src: emulator.logo },
  }
}

export function performanceOptions(performance: { id: number; label: string }[]): Option[] {
  return performance.map(({ id, label }) => ({ id: id.toString(), name: label }))
}
