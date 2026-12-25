export type ProcessorKind = 'cpu' | 'gpu'

export const PROCESSOR_KINDS = {
  cpu: { title: 'CPUs', noun: 'CPU', example: 'Ryzen 7 7800X3D' },
  gpu: { title: 'GPUs', noun: 'GPU', example: 'GeForce RTX 4070' },
} satisfies Record<ProcessorKind, { title: string; noun: string; example: string }>
