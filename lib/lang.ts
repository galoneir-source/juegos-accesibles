import { usePathname } from 'next/navigation'

// Idiomas del sitio. Todo está en español; bajo /en hay una versión en inglés
// de los juegos de audio (lib/games-en.ts).
export type Lang = 'es' | 'en'

export function langOf(pathname: string): Lang {
  return pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'es'
}

// Idioma de la página actual, para los componentes de juego (cliente): el
// mismo código sirve /pong-audio y /en/audio-pong, y elige los textos con esto.
export function useLang(): Lang {
  return langOf(usePathname())
}
