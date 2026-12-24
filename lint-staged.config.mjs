/** @type {import('lint-staged').Configuration} */
const lintStagedConfig = {
  'package.json': () => [
    'pnpm install --lockfile-only',
    'node scripts/sync-version.js',
    'git add public/sw.js pnpm-lock.yaml',
  ],
  '*.{json,css,md,js,jsx,mjs,ts,tsx}': ['prettier --write'],
  '*.{js,jsx,mjs,ts,tsx}': ['oxlint --fix --no-error-on-unmatched-pattern'],
}

export default lintStagedConfig
