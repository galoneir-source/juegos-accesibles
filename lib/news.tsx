import Link from 'next/link'
import type { ReactNode } from 'react'
import type { GAMES } from '@/lib/games'

const LINK = 'text-[#ffd700] underline hover:text-white'

// Del más reciente al más antiguo. Solo cambios que nota quien juega; al
// desplegar algo así, añadir una entrada arriba del todo. Si trae un juego nuevo,
// poner su id en `newGame`: la portada muestra el último juego y la última fecha.
type Entry = { date: string; label: string; newGame?: (typeof GAMES)[number]['id']; items: ReactNode[] }

export const NEWS: Entry[] = [
  {
    date: '2026-12-27',
    label: '27 de diciembre de 2026',
    items: [
      'Aventuras de texto: el objeto que abre los pasos cerrados ya no se gasta, puedes escribir «norte» o «n» en vez de «ir norte» y «ayuda» para oír las órdenes, y cada mensaje se lee una sola vez. Los 5 puntos por zona se dan solo la primera vez que entras.',
      <><Link key="t" href="/tetris" className={LINK}>Tetris</Link> dice la pieza siguiente, hacia dónde mira la actual y qué columnas ocupa. Al salir con Escape se pone en pausa.</>,
      <><Link key="w" href="/wordle" className={LINK}>Wordle</Link> tiene la Ñ y no gasta intento si la palabra no está en el diccionario.</>,
      'Al terminar una partida, el foco va al título del resultado.',
      'Aventuras de texto: si recargas o cierras en mitad de un combate, al continuar sigues peleando donde lo dejaste. Si el jefe final había desaparecido de tu partida guardada, vuelve a estar en su sitio.',
    ],
  },
  {
    date: '2026-12-26',
    label: '26 de diciembre de 2026',
    items: [
      // <a> normal: la carga completa cambia el lang de <html>.
      <>Los cuatro juegos de audio se pueden jugar también <a key="en" href="/en" hrefLang="en" className={LINK}>en inglés</a>.</>,
      <>En <Link key="m" href="/memory-sonidos" className={LINK}>Memory de Sonidos</Link> y <Link key="s" href="/secuencias" className={LINK}>Secuencias</Link> puedes hacer que el lector de pantalla calle mientras suenan los tonos.</>,
    ],
  },
  {
    date: '2026-12-18',
    label: '18 de diciembre de 2026',
    items: [
      'Los juegos ya no pierden el foco cuando se desactiva o desaparece el botón que acabas de pulsar: no hay que volver a buscar el juego con el lector de pantalla.',
      'Los formularios de la cuenta tampoco pierden el foco al enviarse, y el inicio de sesión y el registro conservan lo que habías escrito si hay un error (salvo la contraseña).',
    ],
  },
  {
    date: '2026-11-11',
    label: '11 de noviembre de 2026',
    items: [
      'Juegos de cartas: corregidos varios fallos que podían estropear una partida de Truco, Póker, Gin Rummy, Solitario y Blackjack.',
    ],
  },
  {
    date: '2026-11-10',
    label: '10 de noviembre de 2026',
    items: [
      'Controles táctiles: los juegos de teclado se pueden jugar en móvil y tableta sin teclado físico.',
      'NVDA y JAWS dejan pasar las teclas a los 26 juegos de teclado sin cambiar de modo a mano. Escape saca el foco de la zona de juego.',
      'Control de volumen para los efectos de sonido.',
      <>Las <Link key="a" href="/aventuras-de-texto" className={LINK}>aventuras de texto</Link> se agrupan por ambientación.</>,
      <>En la <Link key="g" href="/generala" className={LINK}>Generala</Link>, el juego pide confirmación antes de tachar una categoría y anuncia la jugada al anotar.</>,
    ],
  },
  {
    date: '2026-11-02',
    label: '2 de noviembre de 2026',
    items: ['Cada juego tiene su propia imagen al compartirlo en redes sociales o mensajería.'],
  },
  {
    date: '2026-10-31',
    label: '31 de octubre de 2026',
    items: [
      <>Direcciones en español: <Link key="h" href="/ahorcado" className={LINK}>/ahorcado</Link> y <Link key="b" href="/el-ultimo-bogatyr" className={LINK}>/el-ultimo-bogatyr</Link>. Las antiguas siguen funcionando.</>,
      'Mejoras de accesibilidad con la partida empezada en 2048 y Matemáticas Rápidas, y más contraste en varios juegos.',
    ],
  },
  {
    date: '2026-10-17',
    label: '17 de octubre de 2026',
    items: [
      'El Ahorcado usa palabras reales del diccionario.',
      'Atajos de teclado que ya no chocan con los del lector de pantalla, y la barra de atajos anuncia las teclas reales de cada juego.',
    ],
  },
  {
    date: '2026-10-16',
    label: '16 de octubre de 2026',
    items: [
      'Cada juego explica cómo se juega, sus controles y cómo se gana, y sugiere juegos parecidos.',
      'Páginas por categoría (arcade, cartas, palabras, audio, aventuras de texto…) para encontrar antes cada juego.',
    ],
  },
  {
    date: '2026-10-09',
    label: '9 de octubre de 2026',
    items: ['Iniciar sesión funciona también con JavaScript desactivado y te devuelve a la página en la que estabas.'],
  },
  {
    date: '2026-10-02',
    label: '2 de octubre de 2026',
    newGame: 'oeste',
    items: [
      <>Juego nuevo: <Link key="o" href="/oeste" className={LINK}>El Forajido Inmortal</Link>, aventura de texto en el Lejano Oeste.</>,
      'Cuenta: recuperar la contraseña por correo, cambiar nombre, correo y contraseña desde el perfil, y eliminar la cuenta con todas sus puntuaciones.',
      <><Link key="p" href="/privacidad" className={LINK}>Política de privacidad</Link>.</>,
    ],
  },
  {
    date: '2026-10-01',
    label: '1 de octubre de 2026',
    items: ['Breakout se puede jugar en el móvil arrastrando el dedo, y más contraste en el texto de todos los juegos.'],
  },
]
