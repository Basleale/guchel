import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Aleka · Guchel Maed Admin',
  description: 'Private administration portal for Guchel Maed.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
}

export default function AlekaLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <div className="aleka-shell">{children}</div>
}