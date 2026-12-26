import { getVolume } from '@/lib/audio'
import type { Lang } from '@/lib/lang'

const TEXT = {
  es: 'Efectos silenciados: súbelos en «Volumen de efectos». ',
  en: 'Sound effects are muted: turn them up with “Effects volume”. ',
}

// Aviso para el principio de la partida en los juegos de audio. El volumen se
// guarda entre visitas: quien lo dejó a cero podría creer que el juego está
// roto. Con el volumen por encima de cero, cadena vacía.
export function mutedNotice(lang: Lang): string {
  return getVolume() === 0 ? TEXT[lang] : ''
}
