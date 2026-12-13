/** "Brand Model", as devices, CPUs and GPUs are named everywhere on the site. */
export function brandedName(hardware: { modelName: string; brand: { name: string } }): string {
  return `${hardware.brand.name} ${hardware.modelName}`
}
