if (!process.env.npm_config_user_agent?.startsWith('pnpm/')) {
  console.error('Install dependencies with pnpm.')
  process.exit(1)
}
