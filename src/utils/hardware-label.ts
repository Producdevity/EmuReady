interface BrandedHardware {
  modelName: string
  brand: { name: string }
}

export function brandedName(hardware: BrandedHardware): string {
  return `${hardware.brand.name} ${hardware.modelName}`
}

export const INTEGRATED_GRAPHICS_LABEL = 'Integrated Graphics'

export function graphicsLabel(gpu: BrandedHardware | null | undefined): string {
  return gpu ? brandedName(gpu) : INTEGRATED_GRAPHICS_LABEL
}
