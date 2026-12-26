import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import { connection } from 'next/server'
import './globals.css'
import SkipLink from '@/components/accessibility/SkipLink'
import Announcer from '@/components/accessibility/Announcer'

export const metadata: Metadata = {
  metadataBase: new URL('https://juegos.dvillalon.com'),
  title: { default: 'Juegos Accesibles', template: '%s — Juegos Accesibles' },
  description: 'Sitio de juegos completamente accesible para personas con discapacidad visual. Navegación por teclado y compatible con lectores de pantalla.',
  applicationName: 'Juegos Accesibles',
}

export const viewport: Viewport = {
  themeColor: '#0a0a0a',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Todas las páginas se generan en cada petición: así Next.js puede poner en
  // sus <script> el nonce de la CSP de esa petición (ver lib/csp.ts y
  // proxy.ts). Una página prerenderizada no lo llevaría y sus scripts se
  // bloquearían.
  await connection()

  // Idioma de la página: lo pone proxy.ts (inglés en las rutas de EN_PATHS).
  const lang = (await headers()).get('x-lang') === 'en' ? 'en' : 'es'

  return (
    <html lang={lang} className="h-full">
      <body className="min-h-full flex flex-col bg-[#0a0a0a] text-[#f0f0f0]">
        <SkipLink lang={lang} />
        <Announcer />
        {children}
      </body>
    </html>
  )
}
