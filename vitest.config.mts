import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts', 'config/**/*.test.ts'],
    pool: 'threads',
    env: { DATABASE_URL: 'postgresql://unit-tests@127.0.0.1:1/no-database' },
    // `vitest run --changed` (the pre-push hook) runs the whole suite when one of these changes.
    forceRerunTriggers: [
      '**/package.json',
      '**/pnpm-lock.yaml',
      '**/{vitest,vite}.config.*',
      '**/tsconfig.json',
      '**/src/test/**',
      '**/prisma/schema.prisma',
      '**/prisma/sql/**',
    ],
    testTimeout: 15000,
    hookTimeout: 10000,
    reporters: process.env.CI ? [['default', { summary: false }], 'github-actions'] : ['default'],
  },
})
