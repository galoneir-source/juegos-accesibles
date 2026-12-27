// Piezas comunes de las aventuras de texto por zonas (El Forajido Inmortal y
// las que comparten su estructura).

const DIRECTIONS = ['norte', 'sur', 'este', 'oeste']
const SHORT: Record<string, string> = { n: 'norte', s: 'sur', e: 'este', o: 'oeste' }

export function isDirection(s: string): boolean {
  return DIRECTIONS.includes(s)
}

// «norte», «n» e «ir n» valen lo mismo que «ir norte».
// Recibe la orden ya normalizada (minúsculas y sin tildes).
export function expandDirection(cmd: string): string {
  const m = cmd.match(/^(?:(?:ir|go)\s+(?:al?\s+)?)?(norte|sur|este|oeste|n|s|e|o)$/)
  return m ? `ir ${SHORT[m[1]] ?? m[1]}` : cmd
}

export function isHelp(cmd: string): boolean {
  return /^(ayuda|help|comandos|instrucciones|\?)$/.test(cmd)
}

// ── Artículos delante del nombre del enemigo ────────────────────────────────

const FEMININE = new Set([
  'Anguila', 'Araña', 'Arquera', 'Banshee', 'Bruja', 'Criatura', 'Dama', 'Estatua', 'Gorgona',
  'Gárgola', 'Harpia', 'Hidra', 'IA', 'Kunoichi', 'Medusa', 'Momia', 'Muñeca', 'Serpiente',
  'Sombra', 'Titánide', 'Valquiria',
])
// Nombres propios: van sin artículo.
const PROPER = new Set(['Cronos,', 'Deadwood', 'Koschei', 'Kukulkán,', 'Supay,'])

function split(name: string): { article: '' | 'el' | 'la'; rest: string } {
  const rest = name.replace(/^el /i, '')
  if (rest !== name) return { article: 'el', rest }
  const first = name.split(' ')[0]
  if (PROPER.has(first)) return { article: '', rest }
  return { article: FEMININE.has(first) ? 'la' : 'el', rest }
}

// «el Goblin», «la Serpiente gigante», «Deadwood Jack…»
export function the(name: string): string {
  const { article, rest } = split(name)
  return article ? `${article} ${rest}` : rest
}

export function The(name: string): string {
  const s = the(name)
  return s[0].toUpperCase() + s.slice(1)
}

export function toThe(name: string): string {
  return `a ${the(name)}`.replace(/^a el /, 'al ')
}

export function ofThe(name: string): string {
  return `de ${the(name)}`.replace(/^de el /, 'del ')
}

export function One(name: string): string {
  const { article, rest } = split(name)
  return `${article === 'la' ? 'Una' : 'Un'} ${rest}`
}
