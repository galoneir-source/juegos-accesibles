import Game from '@/app/secuencias/page'
import GameExtrasEn from '@/components/games/GameExtrasEn'
import { gameMetadataEn } from '@/lib/games-en'

export const metadata = gameMetadataEn('glass-bridge')

export default function Page() {
  return (
    <>
      <Game />
      <GameExtrasEn slug="glass-bridge" />
    </>
  )
}
