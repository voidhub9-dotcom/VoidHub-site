import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import AntiDebug from '@/components/AntiDebug'
import MaintenanceGate from '@/components/MaintenanceGate'
import './globals.css'
import './public.css'
import { OG_IMAGE } from '@/lib/seo'

const geist = localFont({ src: './fonts/Geist.woff2', variable: '--font-geist', weight: '100 900', display: 'swap' })
const geistMono = localFont({ src: './fonts/GeistMono.woff2', variable: '--font-geist-mono', weight: '100 900', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL('https://www.voidon.top'),
  title: {
    default: 'VoidHub | Free Roblox Scripts',
    template: '%s | VoidHub',
  },
  description:
    'VoidHub is a free Roblox script hub. One loadstring, every supported game, no checkpoints, no ads.',
  keywords: [
    'Roblox scripts', 'free Roblox scripts', 'VoidHub', 'Roblox script hub',
    'Roblox executor', 'Roblox exploits', 'Blox Fruits script', 'free script hub',
    'premium Roblox scripts', 'Roblox hack free',
  ],
  authors: [{ name: 'VoidHub' }],
  creator: 'VoidHub',
  publisher: 'VoidHub',
  robots: { index: true, follow: true },
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
  openGraph: {
    type: 'website',
    siteName: 'VoidHub',
    title: 'VoidHub | Free Roblox Scripts',
    description:
      'Free Roblox scripts. One loadstring, every supported game.',
    url: '/',
    locale: 'en_US',
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'VoidHub | Free Roblox Scripts',
    description:
      'Free Roblox scripts. One loadstring, every supported game.',
    images: [OG_IMAGE],
  },
}

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${geistMono.variable} bg-black-void`}
    >
      <body className="font-body antialiased bg-black-void text-white min-h-screen">
        <AntiDebug />
        <MaintenanceGate>{children}</MaintenanceGate>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
