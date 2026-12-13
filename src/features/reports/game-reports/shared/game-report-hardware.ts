/** "Brand Model", as devices, CPUs and GPUs are named everywhere on the site. */
export function brandedName(hardware: { modelName: string; brand: { name: string } }): string {
  return `${hardware.brand.name} ${hardware.modelName}`
}

/** "Windows 11", without repeating the system name when the author typed it into the version. */
export function osName(label: string, version: string): string {
  const typed = version.trim()
  if (typed === '') return label
  return typed.toLowerCase().startsWith(label.toLowerCase()) ? typed : `${label} ${typed}`
}
