import type { Metadata } from 'next'
import Link from 'next/link'
import { auth, signOut } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { CATEGORIES, GAMES, SITE_NAME, SITE_URL, socialMetadata } from '@/lib/games'
import { NEWS } from '@/lib/news'

const TITLE = 'Juegos accesibles para ciegos gratis, con NVDA, JAWS y VoiceOver'
const DESCRIPTION =
  'Más de 50 juegos gratis y accesibles para personas ciegas o con baja visión: Tetris, Wordle, cartas, puzles, audio y aventuras de texto. Solo con teclado.'

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  ...socialMetadata(TITLE, DESCRIPTION, '/'),
}

// Datos estructurados: el sitio y la lista de juegos. No es un script
// ejecutable; se escapa "<" para que ningún texto pueda cerrar la etiqueta.
const jsonLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      description: DESCRIPTION,
      inLanguage: 'es',
      author: { '@type': 'Person', name: 'Daniel Villalón', url: 'https://dvillalon.com/' },
    },
    {
      '@type': 'ItemList',
      name: 'Juegos accesibles para personas ciegas',
      numberOfItems: GAMES.length,
      itemListElement: GAMES.map((game, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: game.label,
        url: `${SITE_URL}${game.href}`,
      })),
    },
  ],
}).replace(/</g, '\\u003c')

// Cuatro juegos de estilos distintos para quien llega por primera vez.
const STARTERS: { id: (typeof GAMES)[number]['id']; why: string }[] = [
  { id: 'wordle', why: 'palabras. Partidas cortas y sin prisa: adivina una palabra de 5 letras.' },
  { id: 'pong-audio', why: 'sonido. Sigue la pelota de oído; mejor con auriculares.' },
  { id: 'truco', why: 'cartas. Truco argentino contra el ordenador, a 15 puntos.' },
  { id: 'oeste', why: 'aventura de texto. Explora el Lejano Oeste escribiendo órdenes.' },
]

const LINK = 'text-[#ffd700] underline hover:text-white'
const gameById = (id: string) => GAMES.find((game) => game.id === id)!
const latestUpdate = NEWS[0]
const latestGame = NEWS.find((entry) => entry.newGame)

export default async function Home() {
  const session = await auth()
  // El nombre se lee de la base de datos y no del token de sesión: así refleja
  // un cambio de nombre al momento y una cuenta eliminada no aparece como abierta.
  const user = session?.user?.id
    ? await prisma.user.findUnique({ where: { id: session.user.id }, select: { name: true } })
    : null

  return (
    <div className="min-h-screen flex flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#333]">
        <h1 className="text-2xl font-bold text-[#ffd700]">Juegos accesibles gratis para personas ciegas</h1>
        <nav aria-label="Navegación de usuario" className="flex items-center gap-4 flex-wrap">
          {user ? (
            <>
              <span className="text-sm text-[#888]">Hola, {user.name}</span>
              <Link href="/perfil" className="text-[#ffd700] underline hover:text-white text-sm">
                Mi perfil
              </Link>
              <Link href="/tabla-lideres" className="text-[#ffd700] underline hover:text-white text-sm">
                Tabla de líderes
              </Link>
              <form
                action={async () => {
                  'use server'
                  await signOut({ redirectTo: '/' })
                }}
              >
                <button type="submit" className="text-sm text-[#888] hover:text-white underline cursor-pointer">
                  Cerrar sesión
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="text-[#ffd700] underline hover:text-white text-sm">
                Iniciar sesión
              </Link>
              <Link href="/register" className="text-[#ffd700] underline hover:text-white text-sm">
                Registrarse
              </Link>
            </>
          )}
        </nav>
      </header>

      <main id="main-content" className="flex-1 max-w-2xl mx-auto w-full px-6 py-10">
        <p className="text-xl mb-2">Bienvenido al sitio de juegos accesibles</p>
        <p className="text-[#888] mb-8 text-base">
          Todos los juegos se controlan completamente con el teclado y son compatibles con lectores de pantalla como NVDA, JAWS y VoiceOver.
        </p>

        <p lang="en" className="mb-8 text-base">
          {/* <a> normal: la carga completa cambia el lang de <html>. */}
          <a href="/en" hrefLang="en" lang="en" className={LINK}>English: free audio games for blind players</a>
        </p>

        <section aria-labelledby="antes-de-jugar" className="mb-10 p-5 rounded-lg border border-[#333] bg-[#111] text-base leading-relaxed">
          <h2 id="antes-de-jugar" className="text-xl font-bold mb-3">Antes de jugar</h2>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              <strong>No hace falta cuenta.</strong> Si te registras, guardas tus puntuaciones y compites en la tabla de
              líderes. Las partidas a medias de las aventuras de texto se guardan en tu navegador, con cuenta o sin ella.
            </li>
            <li>
              <strong>Navegadores:</strong> versiones recientes de Chrome, Edge o Firefox con NVDA o JAWS en Windows; Safari
              con VoiceOver en Mac, iPhone y iPad. En móvil y tableta, los juegos de teclado muestran controles táctiles.
            </li>
            <li>
              <Link href="/novedades" className="text-[#ffd700] underline hover:text-white">Novedades</Link>: juegos nuevos y
              mejoras recientes. ¿Algo no funciona con tu lector de pantalla? Escribe a{' '}
              <a href="mailto:contacto@dvillalon.com" className="text-[#ffd700] underline hover:text-white">
                contacto@dvillalon.com
              </a>
              .
            </li>
          </ul>
        </section>

        <section aria-labelledby="empieza-por-aqui" className="mb-10 text-base leading-relaxed">
          <h2 id="empieza-por-aqui" className="text-xl font-bold mb-3">Empieza por aquí</h2>
          <p className="mb-3">¿Es tu primera vez? Prueba uno de estos cuatro, cada uno de un estilo:</p>
          <ul className="list-disc pl-6 space-y-2">
            {STARTERS.map(({ id, why }) => (
              <li key={id}>
                <Link href={gameById(id).href} className={LINK}>{gameById(id).label}</Link>: {why}
              </li>
            ))}
          </ul>
          <p className="mt-4">
            {latestGame?.newGame && (
              <>
                Último juego: <Link href={gameById(latestGame.newGame).href} className={LINK}>{gameById(latestGame.newGame).label}</Link>,{' '}
                <time dateTime={latestGame.date}>{latestGame.label}</time>.{' '}
              </>
            )}
            Últimas mejoras: <time dateTime={latestUpdate.date}>{latestUpdate.label}</time>.
          </p>
        </section>

        {CATEGORIES.map((category) => (
          <section key={category.id} aria-labelledby={`cat-${category.id}`} className="mb-10">
            <h2 id={`cat-${category.id}`} className="text-xl font-bold mb-4">
              <Link href={`/${category.slug}`} className="hover:text-[#ffd700] hover:underline">
                {category.label}
              </Link>
            </h2>
            <ul className="space-y-4" role="list">
              {GAMES.filter((game) => game.category === category.id).map((game) => (
                <li key={game.id}>
                  <Link
                    href={game.href}
                    className="block p-5 rounded-lg border border-[#333] bg-[#111] hover:border-[#ffd700] hover:bg-[#1a1a1a] transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#ffd700] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                    aria-describedby={`desc-${game.id}`}
                  >
                    <span className="block text-lg font-bold text-[#ffd700]">{game.label}</span>
                    <span id={`desc-${game.id}`} className="block text-sm text-[#888] mt-1">
                      {game.desc}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>

      <footer className="px-6 py-4 border-t border-[#333] text-center text-sm text-[#999]">
        <p>Navega con Tab entre los juegos o salta de categoría con la tecla H. Presiona Enter para ingresar.</p>
        <p className="mt-2">
          Un proyecto de{' '}
          <a href="https://dvillalon.com/" className="text-[#ffd700] underline hover:text-white">
            Daniel Villalón
          </a>
          {' · '}
          <Link href="/novedades" className="text-[#ffd700] underline hover:text-white">
            Novedades
          </Link>
          {' · '}
          <a href="mailto:contacto@dvillalon.com" className="text-[#ffd700] underline hover:text-white">
            Contacto
          </a>
          {' · '}
          <Link href="/privacidad" className="text-[#ffd700] underline hover:text-white">
            Política de privacidad
          </Link>
        </p>
      </footer>
    </div>
  )
}
