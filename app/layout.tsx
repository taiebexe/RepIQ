import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

const description =
  'Training analytics for Hevy. See volume, frequency, strength trends and personal records across your entire workout history.'

export const metadata: Metadata = {
  title: 'RepIQ — Training analytics for Hevy',
  description,
  metadataBase: new URL('https://rep-iq-ecru.vercel.app'),
  openGraph: {
    title: 'RepIQ — Training analytics for Hevy',
    description,
    siteName: 'RepIQ',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'RepIQ — Training analytics for Hevy',
    description,
  },
}

export const viewport: Viewport = {
  themeColor: '#0c0c0b',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`dark ${inter.variable}`}>
      <body>{children}</body>
    </html>
  )
}
