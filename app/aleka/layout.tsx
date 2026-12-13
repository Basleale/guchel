import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: "ጉቸል ADMIN — Guchel Ma'ed Portal",
  description:
    "Guchel Ma'ed Aleka Admin Portal — Menu, Newsfeed, Reviews & Analytics.",
  applicationName: 'ጉቸል ADMIN',
  manifest: '/manifest-aleka.json',
  robots: {
    index: false,
    follow: false,
  },
  appleWebApp: {
    capable: true,
    title: 'ጉቸል ADMIN',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      {
        url: '/Mlog.png',
        type: 'image/png',
      },
      {
        url: '/api/pwa-icon?size=192&variant=admin',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        url: '/api/pwa-icon?size=512&variant=admin',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
    shortcut: ['/Mlog.png'],
    apple: [
      {
        url: '/api/pwa-icon?size=180&variant=admin',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  },
}

export const viewport: Viewport = {
  themeColor: '#1e1008',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function AlekaLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return <>{children}</>
}