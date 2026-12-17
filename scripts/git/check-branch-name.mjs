const toolName = /(^|[/_-])(claude|anthropic|copilot|codex|chatgpt|gpt|gemini)([/_-]|$)/i
const toolPrefix = /^(ai|cursor|devin)[/_-]/i

const branches = process.argv.slice(2)
const offending = branches.filter((branch) => toolName.test(branch) || toolPrefix.test(branch))
if (offending.length > 0) {
  console.error(`Branch names must describe the change, not the tool: ${offending.join(', ')}`)
  process.exit(1)
}
