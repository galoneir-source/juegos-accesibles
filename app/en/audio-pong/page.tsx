import Game from '@/app/pong-audio/page'
import GameExtrasEn from '@/components/games/GameExtrasEn'
import { gameMetadataEn } from '@/lib/games-en'

export const metadata = gameMetadataEn('audio-pong')

export default function Page() {
  return (
    <>
      <Game />
      <GameExtrasEn slug="audio-pong" />
    </>
  )
}
