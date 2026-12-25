/**
 * Writes the favicons, app icons, notification badge, logo files and share picture from
 * `src/components/logo`. Run it with `pnpm logo:images` after a change of the logo or its colors.
 */
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import { Logo } from '@/components/logo/Logo'
import { type LogoSize, PEG_GRIDS } from '@/components/logo/peg-grid'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const FONT_FOLDER = path.join(ROOT, 'src/app/fonts/host-grotesk')

/** The dark board of the Android app icon. */
const BOARD = { top: '#25505a', bottom: '#1a3a42' }
const ROUNDED_CORNER = 0.22
/** A phone may cut a maskable icon to a circle of 80 percent. */
const MASKABLE_SHARE = 0.62

interface Picture {
  width: number
  height: number
  children: ReactNode
}

function drawSvg(picture: Picture) {
  return renderToStaticMarkup(
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={picture.width}
      height={picture.height}
      viewBox={`0 0 ${picture.width} ${picture.height}`}
    >
      {picture.children}
    </svg>,
  )
}

const drawPng = (picture: Picture) =>
  sharp(Buffer.from(drawSvg(picture)))
    .png()
    .toBuffer()

function Board(props: { width: number; height: number; corner?: number }) {
  return (
    <>
      <linearGradient id="board" x1={0} x2={0} y1={0} y2={1}>
        <stop offset={0} stopColor={BOARD.top} />
        <stop offset={1} stopColor={BOARD.bottom} />
      </linearGradient>
      <rect width={props.width} height={props.height} rx={props.corner} fill="url(#board)" />
    </>
  )
}

interface IconShape {
  size: LogoSize
  /** Whole pixels per peg keep the pegs of a small icon sharp. */
  pixelsPerPeg: number
  isRounded: boolean
}

function drawIcon(size: number, shape: IconShape) {
  const { columns, rows } = PEG_GRIDS[shape.size]
  return drawPng({
    width: size,
    height: size,
    children: (
      <>
        <Board
          width={size}
          height={size}
          corner={shape.isRounded ? size * ROUNDED_CORNER : undefined}
        />
        <Logo
          x={(size - columns * shape.pixelsPerPeg) / 2}
          y={(size - rows * shape.pixelsPerPeg) / 2}
          width={columns * shape.pixelsPerPeg}
          size={shape.size}
          scheme="dark"
        />
      </>
    ),
  })
}

/** The logo takes as much of the width as in the Android app icon. */
const largeIcon = (size: number, isRounded: boolean, share = 0.76) =>
  drawIcon(size, {
    size: 'medium',
    pixelsPerPeg: (size * share) / PEG_GRIDS.medium.columns,
    isRounded,
  })

/** Android fills the shape of the badge with its own color, so only the pegs count. */
async function drawBadge() {
  const pegs = await sharp(
    Buffer.from(
      drawSvg({
        width: 96,
        height: 96,
        children: <Logo x={3} y={18} width={90} size="small" />,
      }),
    ),
  )
    .ensureAlpha()
    .extractChannel('alpha')
    .toBuffer()
  return sharp({ create: { width: 96, height: 96, channels: 3, background: '#ffffff' } })
    .joinChannel(pegs)
    .png()
    .toBuffer()
}

/** An ICO file is a list of sizes followed by the PNG files themselves. */
function toIco(images: { size: number; png: Buffer }[]) {
  const header = Buffer.alloc(6 + images.length * 16)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  for (const [index, { size, png }] of images.entries()) {
    const entry = 6 + index * 16
    header.writeUInt8(size, entry)
    header.writeUInt8(size, entry + 1)
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(png.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += png.length
  }
  return Buffer.concat([header, ...images.map((image) => image.png)])
}

function drawText(text: string, weight: 'Bold' | 'Medium', size: number, color: string) {
  return sharp({
    text: {
      text: `<span foreground="${color}">${text}</span>`,
      font: `Host Grotesk ${weight} ${size}`,
      fontfile: path.join(FONT_FOLDER, `HostGrotesk-${weight}.ttf`),
      dpi: 72,
      rgba: true,
    },
  })
    .png()
    .toBuffer()
}

async function drawSharePicture() {
  const width = 1200
  const height = 630
  const board = await drawPng({
    width,
    height,
    children: (
      <>
        <Board width={width} height={height} />
        <Logo x={(width - 494) / 2} y={76} width={494} scheme="dark" />
      </>
    ),
  })
  const [name, detail] = await Promise.all([
    drawText('EmuReady', 'Bold', 96, '#ffffff'),
    drawText('Compatibility Reports for handhelds, phones and PCs', 'Medium', 36, '#c9dadd'),
  ])
  const middle = async (text: Buffer, top: number) => {
    const { width: textWidth } = await sharp(text).metadata()
    return { input: text, top, left: Math.round((width - textWidth) / 2) }
  }
  return sharp(board)
    .composite([await middle(name, 410), await middle(detail, 530)])
    .png({ compressionLevel: 9 })
    .toBuffer()
}

function write(file: string, content: Buffer | string) {
  writeFileSync(path.join(ROOT, 'public', file), content)
}

const icon16 = await drawIcon(16, { size: 'tiny', pixelsPerPeg: 2, isRounded: true })
const icon32 = await drawIcon(32, { size: 'small', pixelsPerPeg: 3, isRounded: true })
const icon48 = await drawIcon(48, { size: 'small', pixelsPerPeg: 5, isRounded: true })

write('favicon/favicon-16x16.png', icon16)
write('favicon/favicon-32x32.png', icon32)
write(
  'favicon.ico',
  toIco([
    { size: 16, png: icon16 },
    { size: 32, png: icon32 },
    { size: 48, png: icon48 },
  ]),
)
write('favicon/apple-touch-icon.png', await largeIcon(180, false))
write('favicon/android-chrome-192x192.png', await largeIcon(192, true))
write('favicon/android-chrome-512x512.png', await largeIcon(512, true))
write('favicon/maskable-512x512.png', await largeIcon(512, false, MASKABLE_SHARE))
write('favicon/badge-96x96.png', await drawBadge())
write('logo/460x460.png', await largeIcon(460, false))
write('logo/460x460_rounded.png', await largeIcon(460, true))
write('logo/pegs.svg', renderToStaticMarkup(<Logo width={36} />))
write('og-image.png', await drawSharePicture())
