interface SourceBase {
  /** Saved in report values as "[name] ...", so renaming a source unlists those reports' driver. */
  name: string
  /** Leaves out files an earlier source already lists. */
  skipListedFiles?: boolean
}

interface GitHubReleasesSource extends SourceBase {
  type: 'github-releases'
  repository: string
  /** Keeps only matching files, for repositories that also publish builds emulators cannot load. */
  files?: RegExp
  /** Keeps only the newest releases, for repositories that publish several builds a day. */
  latest?: number
}

interface GameNativeManifestSource extends SourceBase {
  type: 'gamenative-manifest'
  url: string
}

export type DriverSource = GitHubReleasesSource | GameNativeManifestSource

export const DRIVER_SOURCES: DriverSource[] = [
  {
    type: 'github-releases',
    name: 'Mr. Purple Turnip',
    repository: 'MrPurple666/purple-turnip',
  },
  {
    type: 'github-releases',
    name: 'GameHub Adreno 8xx',
    repository: 'eden-emulator/GameHub-8Elite-Drivers',
  },
  {
    type: 'github-releases',
    name: 'KIMCHI Turnip',
    repository: 'K11MCH1/AdrenoToolsDrivers',
  },
  {
    type: 'github-releases',
    name: 'whitebelyash',
    repository: 'whitebelyash/AdrenoToolsDrivers',
  },
  {
    type: 'github-releases',
    name: 'StevenMXZ',
    repository: 'StevenMXZ/Adreno-Tools-Drivers',
  },
  {
    type: 'github-releases',
    name: 'DroidDeck',
    repository: 'Droid-Deck/Drivers',
  },
  {
    type: 'github-releases',
    name: 'Banners Turnip',
    repository: 'The412Banner/Banners-Turnip',
    files: /^(?!.*-(?:Linux|Wayland)\.zip$)Turnip-.+\.zip$/,
    latest: 30,
  },
  {
    type: 'github-releases',
    name: 'WinNative Turnip',
    repository: 'WinNative-Emu/Drivers',
    files: /^WN-Turnip-.+\.zip$/,
  },
  {
    type: 'github-releases',
    name: 'Weab-Chan Freedreno',
    repository: 'Weab-chan/freedreno_turnip-CI',
  },
  {
    type: 'github-releases',
    name: 'Balemuni Aurora Turnip',
    repository: 'Balemuni/Balemunis-Aurora',
  },
  {
    type: 'github-releases',
    name: 'faux123 Turnip',
    repository: 'faux123/turnip-faux123-driver',
  },
  {
    type: 'github-releases',
    name: 'ARMSX2 Turnip',
    repository: 'bmdhacks/armsx2-turnip',
  },
  {
    type: 'github-releases',
    name: 'MaliSX2',
    repository: 'bmdhacks/malisx2',
  },
  {
    type: 'github-releases',
    name: 'FristOneRR PanVK',
    repository: 'FristOneRR/FristOneRR-Panvk-Driver',
  },
  {
    type: 'github-releases',
    name: 'faux123 PanVK',
    // The other device repositories publish the same versions under the same file names.
    repository: 'faux123/panvk-faux123-driver-rp4pro',
  },
  {
    type: 'github-releases',
    name: 'MineGraph PanVK',
    repository: 'MineGraph-bilibili/panvk-Android',
  },
  {
    type: 'github-releases',
    name: 'DroidDeck Non-Adreno',
    repository: 'The412Banner/droiddeck-nonadreno-drivers',
    files: /^(?:RADV|PanVK)-.+-Pair\.zip$/,
  },
  {
    type: 'github-releases',
    name: 'zenithblue PanVK',
    repository: 'zenithblue-oss/panvk-kbase-android',
    files: /(?:-adrenotools|\.adpkg)\.zip$/,
  },
  {
    type: 'github-releases',
    name: 'JimVulkan PanVK',
    repository: 'JimVulkan/mali-panvk',
    files: /^mali-panvk-\d[\w.-]*\.zip$/,
  },
  {
    type: 'github-releases',
    name: 'TurnipZ',
    repository: 'AlexSanz0902/turnip-sd865-z',
  },
  {
    type: 'github-releases',
    name: 'Vauzi-17 Turnip',
    repository: 'Vauzi-17/710',
  },
  {
    type: 'github-releases',
    name: 'Qualcomm Adreno',
    repository: 'zoerakk/qualcomm-adreno-driver',
    skipListedFiles: true,
  },
  {
    type: 'gamenative-manifest',
    name: 'GameNative',
    url: 'https://raw.githubusercontent.com/utkarshdalal/GameNative/master/manifest.json',
    skipListedFiles: true,
  },
]

export function isDriverFile(source: GitHubReleasesSource, name: string) {
  return source.files
    ? source.files.test(name)
    : /\.(?:zip|adpkg)$/i.test(name) && !name.toLowerCase().includes('source')
}
