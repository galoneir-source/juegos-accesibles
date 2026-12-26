import GameExtras from '@/components/games/GameExtras'
import { gameMetadata } from '@/lib/games'
import { englishAlternates } from '@/lib/games-en'

export const metadata = gameMetadata('laberinto-audio', englishAlternates('audio-maze'))

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <GameExtras slug="laberinto-audio" />
    </>
  )
}
