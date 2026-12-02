import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'ጉቸል ማዕድ | በትጋት የተሰራ፣ በፍቅር የቀረበ',
  description: 'ጉቸል ማዕድ — የኢትዮጵያ ባህላዊ ምግብ፣ በትጋት የተሰራ እና በፍቅር የቀረበ። ሰሚት ሳፋሪ፣ አዲስ አበባ።',
  generator: 'v0.app',
  other: {
    google: 'notranslate',
  },
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#eadbc6' },
    { media: '(prefers-color-scheme: dark)', color: '#23180f' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="am" translate="no" className="notranslate">
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}