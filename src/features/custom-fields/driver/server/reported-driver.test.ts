import { describe, expect, it } from 'vitest'
import { reportedDriverId } from './reported-driver'

describe('reportedDriverId', () => {
  it.each([
    ['Default System Driver', 'system'],
    ['[KIMCHI Turnip] v26 R8|||Turnip_R8.zip', 'KIMCHI Turnip|||Turnip_R8.zip'],
    ['[KIMCHI Turnip] v26 R8 (alt.adpkg)|||alt.adpkg', 'KIMCHI Turnip|||alt.adpkg'],
    ['[GameNative] qcom-849.0|||qcom-849.zip', 'GameNative|||qcom-849.zip'],
  ])('identifies %s without a catalog request', (answer, id) => {
    expect(reportedDriverId(answer)).toBe(id)
  })

  it.each(
    [
      null,
      true,
      ['Default System Driver'],
      'N/A',
      'system',
      'System default',
      'Turnip_R8.zip',
      '[KIMCHI Turnip] Turnip_R8.zip',
      'KIMCHI Turnip|||Turnip_R8.zip',
      '[Unknown] R8|||Turnip_R8.zip',
      '[KIMCHI Turnip] |||Turnip_R8.zip',
      '[KIMCHI Turnip] R8|||',
      '[KIMCHI Turnip] R8|||file.zip|||extra.zip',
      '[KIMCHI Turnip] R8 (alt.zip)|||file.zip',
      '[KIMCHI Turnip] R8|||/path/to/file.zip',
      '[KIMCHI Turnip] R8|||source.zip',
      '[Banners Turnip] R8|||Turnip-R8-Linux.zip',
    ].map((answer) => ({ answer })),
  )('ignores $answer', ({ answer }) => {
    expect(reportedDriverId(answer)).toBeNull()
  })
})
