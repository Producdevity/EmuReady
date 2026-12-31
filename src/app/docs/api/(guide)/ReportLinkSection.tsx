import { MAX_LINK_CONFIG_LENGTH } from '@/app/listings/components/shared/create/report-link'
import { Section } from '@/components/ui/Section'
import { CodeBlock } from './CodeBlock'

const EXAMPLE_CONFIG = '[Renderer]\nuse_disk_shader_cache=true\nresolution_setup=2\n'
const EXAMPLE_IDS = new URLSearchParams({
  gameId: '3f1c9a52-7b0e-4d86-9c41-5a2e8f6d1b07',
  deviceId: '8d4e2b17-c5a3-4f60-b912-0e7f3a9c6d25',
  emulatorId: 'b62f0d94-1e8a-47c3-a5d7-94c1e3f8027a',
})
const EXAMPLE_LINK = `https://www.emuready.com/reports/handheld/new?${EXAMPLE_IDS}#config=${Buffer.from(EXAMPLE_CONFIG).toString('base64url')}`
const EXAMPLE_ENCODING = `Base64.encodeToString(
  config.toByteArray(),
  Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING,
)`

const PARAMETERS = [
  { name: 'gameId', page: 'Both', value: 'ID from games.get or games.matchTitles' },
  {
    name: 'emulatorId',
    page: 'Both',
    value: 'ID from emulators.get. The emulator must run the system of the game.',
  },
  { name: 'deviceId', page: 'Handheld', value: 'ID from devices.get or devices.recognize' },
  { name: 'cpuId', page: 'PC', value: 'ID from cpus.get' },
  { name: 'gpuId', page: 'PC', value: 'ID from gpus.get' },
  {
    name: '#config',
    page: 'Both',
    value: `Text of a settings file of Eden or Azahar (.ini) or GameNative (.json), as base64url of UTF-8. At most ${MAX_LINK_CONFIG_LENGTH.toLocaleString('en')} characters. Needs emulatorId.`,
  },
]

export function ReportLinkSection() {
  return (
    <Section title="Link to a filled in report" id="report-link">
      <p>
        Your app can open the page for a new Compatibility Report with the fields filled in. The
        user signs in, checks them, adds a rating and sends the report.
      </p>
      <CodeBlock className="mt-3">{EXAMPLE_LINK}</CodeBlock>
      <p className="mt-3">
        Use <code>/reports/handheld/new</code> for a Handheld Report and{' '}
        <code>/reports/pc/new</code> for a PC Report. Every parameter is optional. The user's last
        report can fill in parts that you leave out. The page names the parts of the link that it
        could not fill in.
      </p>
      <div className="mt-3 rounded-card bg-card-face shadow-raised">
        <table className="w-full text-left">
          <caption className="sr-only">Parameters of the link</caption>
          <thead>
            <tr>
              <th scope="col" className="py-2.5 pr-3 pl-4 font-semibold">
                Parameter
              </th>
              <th scope="col" className="py-2.5 pr-3 font-semibold">
                Report
              </th>
              <th scope="col" className="py-2.5 pr-4 font-semibold">
                Value
              </th>
            </tr>
          </thead>
          <tbody>
            {PARAMETERS.map((parameter) => (
              <tr key={parameter.name} className="border-t align-top">
                <th scope="row" className="py-2.5 pr-3 pl-4 font-normal">
                  <code>{parameter.name}</code>
                </th>
                <td className="py-2.5 pr-3">{parameter.page}</td>
                <td className="py-2.5 pr-4 wrap-anywhere">{parameter.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3">
        The part after <code>#</code> is not sent to the server when the page opens. On Android,
        encode the settings like this:
      </p>
      <CodeBlock className="mt-3">{EXAMPLE_ENCODING}</CodeBlock>
    </Section>
  )
}
