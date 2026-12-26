'use server'

import { revalidatePath } from 'next/cache'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { isGameId, MAX_POINTS, type GameId } from '@/lib/scores'
import { hit } from '@/lib/rate-limit'
import type { Lang } from '@/lib/lang'

export type { GameId }

const ERRORS = {
  es: {
    signIn: 'Debes iniciar sesión para guardar puntuaciones.',
    invalid: 'Puntuación no válida.',
    tooMany: 'Demasiadas puntuaciones seguidas. Espera un minuto.',
    expired: 'Tu sesión ya no es válida. Vuelve a iniciar sesión.',
  },
  en: {
    signIn: 'You need to sign in to save scores. The sign-in page is in Spanish for now.',
    invalid: 'Invalid score.',
    tooMany: 'Too many scores in a row. Please wait a minute.',
    expired: 'Your session is no longer valid. Please sign in again.',
  },
}

export async function saveScore(game: GameId, points: number, lang: Lang = 'es') {
  // Se puede llamar con cualquier argumento: lo que no sea 'en' es español.
  const errors = ERRORS[lang === 'en' ? 'en' : 'es']
  const session = await auth()
  if (!session?.user?.id) return { error: errors.signIn }
  if (!isGameId(game) || !Number.isSafeInteger(points) || points < 0 || points > MAX_POINTS) {
    return { error: errors.invalid }
  }

  // Una partida guarda una puntuación al terminar; 20 por minuto sobran y
  // evitan que una cuenta llene la base de datos llamando a la acción en bucle.
  if (!hit(`score:${session.user.id}`, 20, 60 * 1000)) {
    return { error: errors.tooMany }
  }

  // La sesión (JWT) sigue siendo válida en otros dispositivos después de
  // eliminar la cuenta; sin esta comprobación el create fallaría con un 500.
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true } })
  if (!user) return { error: errors.expired }

  await prisma.score.create({
    data: { userId: user.id, game, points },
  })

  revalidatePath('/perfil')
  revalidatePath('/tabla-lideres')
  return { ok: true }
}
