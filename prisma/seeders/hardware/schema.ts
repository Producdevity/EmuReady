import { z } from 'zod'

const SocSchema = z.object({
  name: z.string(),
  manufacturer: z.string(),
  architecture: z.string().nullable(),
  processNode: z.string().nullable(),
  cpuCores: z.number().int().nullable(),
  gpuModel: z.string().nullable(),
})

const DeviceSchema = z.object({ brand: z.string(), model: z.string(), soc: z.string().nullable() })

const PcPartSchema = z.object({ brand: z.string(), model: z.string() })

export const HardwareCatalogSchema = z.object({
  socs: z.array(SocSchema),
  devices: z.array(DeviceSchema),
  cpus: z.array(PcPartSchema),
  gpus: z.array(PcPartSchema),
})

export type HardwareCatalog = z.infer<typeof HardwareCatalogSchema>
