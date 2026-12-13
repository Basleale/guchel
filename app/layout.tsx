import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: "ጉቸል ማዕድ — Guchel Ma'ed",
  description:
    'በትጋት የተሰራ፣ በፍቅር የቀረበ — Traditional Ethiopian Kitchen in Summit Safari, Addis Ababa.',
  applicationName: 'ጉቸል ማዕድ',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    title: 'ጉቸል ማዕድ',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      {
        url: '/api/pwa-icon?size=192&variant=public',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        url: '/api/pwa-icon?size=512&variant=public',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
    apple: [
      {
        url: '/api/pwa-icon?size=180&variant=public',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  },
  formatDetection: {
    telephone: false,
  },
}

export const viewport: Viewport = {
  themeColor: '#24130a',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="am" translate="no" className="notranslate">
      <head>
        <meta name="google" content="notranslate" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.__guchelInstallPrompt = null;
              window.addEventListener('beforeinstallprompt', function(e) {
                e.preventDefault();
                window.__guchelInstallPrompt = e;
              });
            `,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Noto+Sans+Ethiopic:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="notranslate">{children}</body>
    </html>
  )
}