import cpusJson from './cpus.json'
import devicesJson from './devices.json'
import gpusJson from './gpus.json'
import { HardwareCatalogSchema, type HardwareCatalog } from './schema'
import socsJson from './socs.json'

/** Exported from production by export.ts; edit production, then export again. */
export const hardwareCatalog: HardwareCatalog = HardwareCatalogSchema.parse({
  socs: socsJson,
  devices: devicesJson,
  cpus: cpusJson,
  gpus: gpusJson,
})
