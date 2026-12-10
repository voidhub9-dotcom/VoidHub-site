import type { Metadata } from 'next'
import { OG_IMAGE } from '@/lib/seo'

export const metadata: Metadata = {
  title: 'Supported Games — Free Scripts',
  description:
    'Browse every game VoidHub supports. One universal loadstring covers the whole catalog — auto farm, ESP and more, updated daily. Free scripts, one key.',
  openGraph: {
    type: 'website',
    siteName: 'VoidHub',
    images: [OG_IMAGE],
    title: 'Supported Games — Free Scripts | VoidHub',
    description:
      'One universal loadstring covers the whole catalog — auto farm, ESP and more, updated daily. Free scripts, one key.',
  },
  twitter: {
    card: 'summary_large_image',
    images: [OG_IMAGE],
    title: 'Supported Games — Free Scripts | VoidHub',
    description:
      'One universal loadstring covers the whole catalog — auto farm, ESP and more, updated daily. Free scripts, one key.',
  },
}

export default function GamesLayout({ children }: { children: React.ReactNode }) {
  return children
}
