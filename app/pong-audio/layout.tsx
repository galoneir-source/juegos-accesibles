import GameExtras from '@/components/games/GameExtras'
import { gameMetadata } from '@/lib/games'
import { englishAlternates } from '@/lib/games-en'

export const metadata = gameMetadata('pong-audio', englishAlternates('audio-pong'))

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <GameExtras slug="pong-audio" />
    </>
  )
}
