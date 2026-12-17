function parseArrayParam(param: string | null): string[] {
  if (!param) return []
  try {
    const decoded = decodeURIComponent(param)
    const parsed = JSON.parse(decoded)
    return Array.isArray(parsed) ? parsed : [parsed]
  } catch {
    try {
      const parsed = JSON.parse(param)
      return Array.isArray(parsed) ? parsed : [parsed]
    } catch {
      return param ? [param] : []
    }
  }
}

function parseNumberArrayParam(param: string | null): number[] {
  if (!param) return []
  try {
    const decoded = decodeURIComponent(param)
    const parsed = JSON.parse(decoded)
    if (Array.isArray(parsed)) {
      return parsed.map((v) => Number(v)).filter((n) => !isNaN(n) && n !== 0)
    } else {
      const num = Number(parsed)
      return !isNaN(num) && num !== 0 ? [num] : []
    }
  } catch {
    try {
      const parsed = JSON.parse(param)
      if (Array.isArray(parsed)) {
        return parsed.map((v) => Number(v)).filter((n) => !isNaN(n) && n !== 0)
      } else {
        const num = Number(parsed)
        return !isNaN(num) && num !== 0 ? [num] : []
      }
    } catch {
      const num = Number(param)
      return !isNaN(num) && num !== 0 ? [num] : []
    }
  }
}

export { parseArrayParam, parseNumberArrayParam }
