import Link from 'next/link'
import { GAMES_EN, HOME_EN, homeMetadataEn } from '@/lib/games-en'

export const metadata = homeMetadataEn()

const LINK = 'text-[#ffd700] underline hover:text-white'
const CONTACT = 'contacto@dvillalon.com'

export default function HomeEn() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#333]">
        <h1 className="text-2xl font-bold text-[#ffd700]">{HOME_EN.title}</h1>
      </header>

      <main id="main-content" className="flex-1 max-w-2xl mx-auto w-full px-6 py-10 leading-relaxed">
        <p className="mb-8">
          Four games built around sound. They run in your browser, with nothing to install, and are designed to be
          played with NVDA, JAWS or VoiceOver. Headphones are recommended: what you hear in each ear is part of the game.
        </p>

        <section aria-labelledby="games" className="mb-10">
          <h2 id="games" className="text-xl font-bold mb-4">Games</h2>
          <ul className="space-y-4" role="list">
            {GAMES_EN.map((game) => (
              <li key={game.slug}>
                <Link
                  href={`/en/${game.slug}`}
                  className="block p-5 rounded-lg border border-[#333] bg-[#111] hover:border-[#ffd700] hover:bg-[#1a1a1a] transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#ffd700] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                  aria-describedby={`desc-${game.slug}`}
                >
                  <span className="block text-lg font-bold text-[#ffd700]">{game.label}</span>
                  <span id={`desc-${game.slug}`} className="block text-sm text-[#888] mt-1">{game.desc}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="before-you-play">
          <h2 id="before-you-play" className="text-xl font-bold mb-3">Before you play</h2>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              <strong>You don’t need an account.</strong> An account is only for saving your scores, and the sign-in
              pages are in Spanish for now.
            </li>
            <li>
              <strong>Browsers:</strong> recent versions of Chrome, Edge or Firefox with NVDA or JAWS on Windows, or
              Safari with VoiceOver on Mac, iPhone and iPad. Phones and tablets get on-screen controls.
            </li>
            <li>
              Something not working with your screen reader? Write to{' '}
              <a href={`mailto:${CONTACT}`} className={LINK}>{CONTACT}</a>.
            </li>
          </ul>
        </section>
      </main>

      <footer className="px-6 py-4 border-t border-[#333] text-center text-sm text-[#999]">
        <p>
          A project by <a href="https://dvillalon.com/" hrefLang="es" className={LINK}>Daniel Villalón</a>
          {' · '}
          {/* <a> normal: la carga completa cambia el lang de <html>. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" lang="es" hrefLang="es" className={LINK}>Más de 50 juegos en español</a>
        </p>
      </footer>
    </div>
  )
}
