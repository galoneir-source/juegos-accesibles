import type { Metadata } from 'next'
import { SITE_URL, type OgImage } from '@/lib/games'

// Catálogo de la versión en inglés: por ahora, los cuatro juegos de audio.
// Cada uno usa el mismo componente que el juego en español (app/<es>/page.tsx),
// que toma los textos en inglés por la ruta (lib/lang.ts). Para añadir otro:
// textos `en` en el juego, entrada aquí, app/en/<slug>/page.tsx y sus botones
// en lib/touch-controls.ts. El sitemap, proxy.ts, las imágenes para redes y los
// enlaces entre idiomas salen de esta lista.

export const SITE_NAME_EN = 'Accessible Games'

export type GameEn = {
  slug: string
  es: string // slug del juego en español
  label: string
  meta: string
  desc: string
  how: string
  controls: string
  scoring: string
}

export const GAMES_EN: GameEn[] = [
  {
    slug: 'audio-pong',
    es: 'pong-audio',
    label: 'Audio Pong',
    meta: 'Pong for blind players: hear where the ball is through stereo panning and pitch, and move your paddle with the keyboard. Free, in your browser.',
    desc: 'Classic Pong, played by ear. Stereo tells you where the ball is from left to right, and pitch tells you how high it is.',
    how: 'Classic Pong, played by ear. The ball is panned in stereo according to its horizontal position, and its pitch rises or falls with its height. As it approaches your paddle the sound repeats faster, like a parking sensor. Your paddle, your opponent’s paddle and the walls each make a different sound. Press Space to hear where the ball is right now.',
    controls: 'Up and Down arrows, or W and S, move your paddle, which is the one on the left. Space plays the position of the ball, R reads the score and H reads the instructions.',
    scoring: 'The first to reach 7 points wins. From Easy to Medium to Hard the ball gets faster and your opponent reacts better. You get a higher score on harder levels.',
  },
  {
    slug: 'audio-maze',
    es: 'laberinto-audio',
    label: 'Audio Maze',
    meta: 'Audio maze for blind players: find the exit by sound alone, using an audio compass for direction and distance. Free, in your browser, no sign-up.',
    desc: 'Find your way out of a maze by sound alone. An audio compass tells you the direction and distance of the exit.',
    how: 'You find your way through a maze by ear. You hear your footsteps as you move and a thud when you hit a wall. Press Space for the compass: it plays further to the right the more columns there are between you and the exit, and its pitch rises as you get closer. It also plays by itself every 5 seconds. Press R and your screen reader tells you where you are and which ways are open.',
    controls: 'Arrow keys or WASD to move, Space for the compass, R for your position and the open directions, and H for the instructions.',
    scoring: 'You start in the top left corner and the exit is in the bottom right. There are three sizes: Easy (7×7), Medium (11×11) and Hard (15×15), each with a step limit. The fewer steps you take, the more points you get, and the maze is different every time.',
  },
  {
    slug: 'sound-memory',
    es: 'memory-sonidos',
    label: 'Sound Memory',
    meta: 'Sound memory game for blind players: listen to a sequence of notes and repeat it in the same order. Free, keyboard only, works with screen readers.',
    desc: 'Listen to a sequence of notes and play it back in the same order. Each round adds one more.',
    how: 'A memory game with nothing to look at: the game plays a sequence of notes and you repeat it in the same order. Each of the 8 buttons has its own note, so with a little practice you will recognize them by ear.',
    controls: 'Keys 1 to 8, or the numbered buttons, play the notes. R reads the level and score, and H reads the instructions. On the start screen you can uncheck “Announce each tone” to keep your screen reader quiet while the sequence plays.',
    scoring: 'You start with 3 notes and each round adds one more, up to 8. One mistake ends the game.',
  },
  {
    slug: 'glass-bridge',
    es: 'secuencias',
    label: 'Glass Bridge',
    meta: 'Audio memory game for blind players: cross a glass bridge by remembering which panels are safe. High tone, safe; low tone, danger. Free to play.',
    desc: 'Cross a bridge of glass panels. A high tone means safe and a low tone means danger: memorize them all, then jump.',
    how: 'You have to cross a bridge made of glass panels. Before you jump, you hear the two panels in every row, left and then right: a high tone is a safe panel and a low tone is one that will break. First you listen, then you jump from memory.',
    controls: 'Left arrow or A jumps to the left panel, and Right arrow or D jumps to the right one. R reads your current row and H reads the instructions. On the start screen you can uncheck “Announce each tone” to keep your screen reader quiet while the sequence plays.',
    scoring: 'There are three bridge lengths: 5 jumps on Easy, 8 on Medium and 12 on Hard. You get points for every jump and a bonus for reaching the other side.',
  },
]

// Rutas en inglés, con /en incluida.
export const EN_PATHS = ['/en', ...GAMES_EN.map((g) => `/en/${g.slug}`)]

export function gameEnBySlug(slug: string): GameEn {
  const game = GAMES_EN.find((g) => g.slug === slug)
  if (!game) throw new Error(`Juego en inglés desconocido: ${slug}`)
  return game
}

// hreflang de un juego que está en los dos idiomas; las dos páginas llevan el mismo.
export function englishAlternates(slug: string): Record<string, string> {
  const game = gameEnBySlug(slug)
  return { es: `/${game.es}`, en: `/en/${slug}` }
}

function metadataEn(title: string, description: string, path: string, image: OgImage): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: {
      title, description, url: path, siteName: SITE_NAME_EN, locale: 'en_US', type: 'website', images: [image],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  }
}

const ogImage = (name: string, alt: string): OgImage => ({ url: `/og/${name}.png`, width: 1200, height: 630, alt })

export const HOME_EN = {
  title: 'Free audio games for blind players',
  meta: 'Four free audio games for blind players: audio Pong, a maze with a sound compass, a memory game and a glass bridge. In your browser, no sign-up.',
}

export function homeMetadataEn(): Metadata {
  const title = `${HOME_EN.title} — ${SITE_NAME_EN}`
  return metadataEn(title, HOME_EN.meta, '/en', ogImage('en', title))
}

export function gameMetadataEn(slug: string): Metadata {
  const game = gameEnBySlug(slug)
  const path = `/en/${slug}`
  const title = `${game.label} for blind players — ${SITE_NAME_EN}`
  const metadata = metadataEn(title, game.meta, path, ogImage(`en-${slug}`, title))
  return { ...metadata, alternates: { canonical: path, languages: englishAlternates(slug) } }
}

export function gameJsonLdEn(slug: string): string {
  const game = gameEnBySlug(slug)
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: game.label,
    description: game.meta,
    url: `${SITE_URL}/en/${slug}`,
    image: `${SITE_URL}/og/en-${slug}.png`,
    genre: 'Audio game',
    gamePlatform: 'Web browser',
    applicationCategory: 'Game',
    operatingSystem: 'Any with a web browser',
    inLanguage: 'en',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' },
    accessMode: ['textual', 'auditory'],
    accessibilityControl: ['fullKeyboardControl'],
    accessibilityAPI: ['ARIA'],
    author: { '@type': 'Person', name: 'Daniel Villalón', url: 'https://dvillalon.com/' },
    isPartOf: { '@id': `${SITE_URL}/#website` },
  }).replace(/</g, '\\u003c')
}
