import Link from 'next/link'
import { GAMES_EN, gameEnBySlug, gameJsonLdEn } from '@/lib/games-en'

const LINK = 'text-[#ffd700] underline hover:text-white'

// Versión en inglés de GameExtras: datos estructurados, cómo se juega y los
// demás juegos en inglés. El enlace al español es un <a> normal (carga
// completa): el lang de <html> lo pone el servidor y no cambia al navegar.
export default function GameExtrasEn({ slug }: { slug: string }) {
  const game = gameEnBySlug(slug)
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: gameJsonLdEn(slug) }} />
      <section aria-labelledby="how-to-play" className="px-6 py-8 border-t border-[#333]">
        <div className="max-w-2xl mx-auto space-y-4 leading-relaxed">
          <h2 id="how-to-play" className="text-xl font-bold">{game.label}: how to play without seeing the screen</h2>
          <p>{game.how}</p>
          <h2 className="text-xl font-bold pt-2">Controls</h2>
          <p>{game.controls}</p>
          <h2 className="text-xl font-bold pt-2">Levels and scoring</h2>
          <p>{game.scoring}</p>
        </div>
      </section>
      <nav aria-labelledby="more-games" className="px-6 py-8 border-t border-[#333]">
        <div className="max-w-2xl mx-auto">
          <h2 id="more-games" className="text-xl font-bold mb-4">More audio games</h2>
          <ul className="space-y-3" role="list">
            {GAMES_EN.filter((g) => g.slug !== slug).map((g) => (
              <li key={g.slug}>
                <Link href={`/en/${g.slug}`} className={LINK}>{g.label}</Link>
                <span className="block text-sm text-[#999] mt-1">{g.desc}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6">
            <a href={`/${game.es}`} lang="es" hrefLang="es" className={LINK}>Este juego en español</a>
          </p>
        </div>
      </nav>
    </>
  )
}
