import type { Metadata } from 'next'
import Link from 'next/link'
import { socialMetadata } from '@/lib/games'
import { NEWS } from '@/lib/news'

export const metadata: Metadata = {
  title: 'Novedades',
  description: 'Juegos nuevos, mejoras de accesibilidad y arreglos de Juegos Accesibles, del más reciente al más antiguo.',
  alternates: { canonical: '/novedades' },
  ...socialMetadata('Novedades — Juegos Accesibles', 'Juegos nuevos, mejoras de accesibilidad y arreglos de Juegos Accesibles.', '/novedades'),
}

const LINK = 'text-[#ffd700] underline hover:text-white'
const CONTACT = 'contacto@dvillalon.com'

export default function NovedadesPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#333]">
        <h1 className="text-xl font-bold text-[#ffd700]">Novedades</h1>
        <Link href="/" className="text-[#ffd700] underline hover:text-white text-sm">← Lobby</Link>
      </header>

      <main id="main-content" className="flex-1 max-w-2xl mx-auto w-full px-6 py-10 space-y-8 leading-relaxed">
        <p>
          Juegos nuevos, mejoras de accesibilidad y arreglos, del más reciente al más antiguo. Si algo no te
          funciona con tu lector de pantalla o tienes una idea, escribe a{' '}
          <a href={`mailto:${CONTACT}`} className={LINK}>{CONTACT}</a>.
        </p>

        {NEWS.map((entry) => (
          <section key={entry.date} aria-labelledby={`n-${entry.date}`}>
            <h2 id={`n-${entry.date}`} className="text-lg font-bold mb-2">
              <time dateTime={entry.date}>{entry.label}</time>
            </h2>
            <ul className="list-disc pl-6 space-y-2">
              {entry.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  )
}
