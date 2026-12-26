import GameExtras from '@/components/games/GameExtras'
import { gameMetadata } from '@/lib/games'
import { englishAlternates } from '@/lib/games-en'

export const metadata = gameMetadata('memory-sonidos', englishAlternates('sound-memory'))

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <GameExtras slug="memory-sonidos" />
    </>
  )
}
