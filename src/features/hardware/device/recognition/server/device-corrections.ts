export interface DeviceCorrection {
  /** Model codes, or names from Google's list. */
  reported: string[]
  /** Brand and model as in our device list. With more than one, the app lets the user choose. */
  devices: string[]
}

/** Devices that Google's list does not have, or names differently than our device list. */
export const DEVICE_CORRECTIONS: DeviceCorrection[] = [
  // Handhelds that report the same model for every memory size or chip.
  { reported: ['AYN Thor'], devices: ['AYN Thor Base', 'AYN Thor Pro', 'AYN Thor Max'] },
  { reported: ['Odin2'], devices: ['AYN Odin 2', 'AYN Odin 2 Pro', 'AYN Odin 2 Max'] },
  { reported: ['Odin2 Mini'], devices: ['AYN Odin 2 Mini', 'AYN Odin 2 Mini Pro'] },
  {
    reported: ['Odin2 Portal'],
    devices: ['AYN Odin 2 Portal', 'AYN Odin 2 Portal Pro', 'AYN Odin 2 Portal Max'],
  },
  {
    reported: ['Odin3'],
    devices: ['AYN Odin 3 Base', 'AYN Odin 3 Pro', 'AYN Odin 3 Max', 'AYN Odin 3 Ultra'],
  },
  {
    reported: ['Odin3 Portal'],
    devices: ['AYN Odin 3 Portal', 'AYN Odin 3 Portal Pro', 'AYN Odin 3 Portal Max'],
  },
  {
    reported: ['KONKR Pocket FIT', 'Pocket FIT'],
    devices: ['AYANEO KONKR Pocket FIT (G3 Gen 3)', 'AYANEO KONKR Pocket FIT (8 Elite)'],
  },

  // Sold in China as 11 Pro+ and everywhere else as 11 Pro.
  { reported: ['NX809J'], devices: ['RedMagic 11 Pro'] },
  { reported: ['NX799J'], devices: ['RedMagic 11 Air'] },
  { reported: ['NX769J'], devices: ['RedMagic 9 Pro', 'RedMagic 9S Pro'] },
  { reported: ['NX729J'], devices: ['RedMagic 8 Pro', 'RedMagic 8S Pro'] },
  { reported: ['NX709J'], devices: ['RedMagic 7', 'RedMagic 7 Pro', 'RedMagic 7S Pro'] },
  { reported: ['NP05J'], devices: ['RedMagic Astra'] },

  { reported: ['TB320FC'], devices: ['Lenovo Y700 2023'] },
  { reported: ['TB321FU'], devices: ['Lenovo Legion Y700 Gen 3'] },
  { reported: ['TB322FC'], devices: ['Lenovo Legion Y700 Gen 4'] },
  { reported: ['TB323FU'], devices: ['Lenovo Legion Y700 Gen 5'] },

  // Samsung sold these with a Snapdragon only.
  { reported: ['Galaxy S23'], devices: ['Samsung Galaxy S23 (SD)'] },
  { reported: ['Galaxy S23+'], devices: ['Samsung Galaxy S23+ (SD)'] },
  { reported: ['Galaxy S23 Ultra'], devices: ['Samsung Galaxy S23 Ultra (SD)'] },
  { reported: ['Galaxy S24 Ultra'], devices: ['Samsung Galaxy S24 Ultra (SD)'] },
  { reported: ['Galaxy S25'], devices: ['Samsung Galaxy S25 (SD)'] },
  { reported: ['Galaxy S25+'], devices: ['Samsung Galaxy S25+ (SD)'] },
  { reported: ['Galaxy S25 Edge'], devices: ['Samsung Galaxy S25 Edge (SD)'] },
  { reported: ['Galaxy S25 Ultra'], devices: ['Samsung Galaxy S25 Ultra (SD)'] },

  { reported: ['Xiaomi 11T'], devices: ['Xiaomi Mi 11T'] },
  { reported: ['Xiaomi 11T Pro'], devices: ['Xiaomi Mi 11T Pro'] },
]
