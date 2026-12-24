import localFont from 'next/font/local'

export const hostGrotesk = localFont({
  src: [
    { path: './fonts/host-grotesk/HostGrotesk-Regular.ttf', weight: '400' },
    { path: './fonts/host-grotesk/HostGrotesk-Medium.ttf', weight: '500' },
    { path: './fonts/host-grotesk/HostGrotesk-SemiBold.ttf', weight: '600' },
    { path: './fonts/host-grotesk/HostGrotesk-Bold.ttf', weight: '700' },
  ],
  variable: '--font-host-grotesk',
})
