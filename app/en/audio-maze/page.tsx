import Game from '@/app/laberinto-audio/page'
import GameExtrasEn from '@/components/games/GameExtrasEn'
import { gameMetadataEn } from '@/lib/games-en'

export const metadata = gameMetadataEn('audio-maze')

export default function Page() {
  return (
    <>
      <Game />
      <GameExtrasEn slug="audio-maze" />
    </>
  )
}
