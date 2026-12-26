import Game from '@/app/memory-sonidos/page'
import GameExtrasEn from '@/components/games/GameExtrasEn'
import { gameMetadataEn } from '@/lib/games-en'

export const metadata = gameMetadataEn('sound-memory')

export default function Page() {
  return (
    <>
      <Game />
      <GameExtrasEn slug="sound-memory" />
    </>
  )
}
