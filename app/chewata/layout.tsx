import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'ጨዋታ · Guchel Maed Games Lounge',
  description: 'In-house table games exclusive to guests visiting Guchel Maed.',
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

export default function ChewataLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <div className="chewata-shell">{children}</div>
}