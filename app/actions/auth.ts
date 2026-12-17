'use server'

import bcrypt from 'bcryptjs'
import { headers } from 'next/headers'
import { AuthError, CredentialsSignin } from 'next-auth'
import { prisma } from '@/lib/db'
import { signIn } from '@/lib/auth'
import { clientIp, hit } from '@/lib/rate-limit'

const MAX_NAME = 50
const MAX_EMAIL = 254
const MAX_PASSWORD = 72 // bcrypt ignora lo que pase de 72 bytes
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Si hay un error, las acciones devuelven lo que se había escrito (nunca la
// contraseña): React vacía el formulario al terminar la acción y así no hay
// que volver a escribir el correo, ni con JavaScript ni sin él.
type RegisterValues = { name: string; email: string; age: boolean }
type RegisterResult = { error?: string; success?: boolean; values?: RegisterValues }

export async function registerUser(_state: unknown, formData: FormData): Promise<RegisterResult> {
  const rawName = formData.get('name')
  const rawEmail = formData.get('email')
  const values: RegisterValues = {
    name: typeof rawName === 'string' ? rawName : '',
    email: typeof rawEmail === 'string' ? rawEmail : '',
    age: formData.get('age') === 'on',
  }
  const fail = (error: string): RegisterResult => ({ error, values })
  const name = values.name.trim()
  const email = values.email.trim().toLowerCase()
  const password = formData.get('password') as string

  if (!name || !email || !password || password.length < 6) {
    return fail('Por favor completa todos los campos. La contraseña debe tener al menos 6 caracteres.')
  }
  // La política de privacidad fija la edad mínima en 14 años (la edad a la
  // que se puede consentir el tratamiento de datos en España).
  if (formData.get('age') !== 'on') {
    return fail('Para crear una cuenta debes confirmar que tienes 14 años o más.')
  }
  if (name.length > MAX_NAME) {
    return fail(`El nombre no puede tener más de ${MAX_NAME} caracteres.`)
  }
  if (email.length > MAX_EMAIL || !EMAIL_RE.test(email)) {
    return fail('Introduce un correo electrónico válido.')
  }
  if (new TextEncoder().encode(password).length > MAX_PASSWORD) {
    return fail('La contraseña es demasiado larga.')
  }
  if (!hit(`register:${clientIp(await headers())}`, 5, 60 * 60 * 1000)) {
    return fail('Demasiados registros desde esta conexión. Inténtalo de nuevo en una hora.')
  }

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    return fail('Ya existe una cuenta con ese correo electrónico.')
  }

  const hashed = await bcrypt.hash(password, 10)
  await prisma.user.create({ data: { name, email, password: hashed } })

  return { success: true }
}

type LoginResult = { error: string; email: string } | undefined

export async function loginUser(_state: unknown, formData: FormData): Promise<LoginResult> {
  const rawEmail = formData.get('email')
  const typed = typeof rawEmail === 'string' ? rawEmail : ''
  const email = typed.trim().toLowerCase()
  const password = formData.get('password') as string
  const raw = formData.get('callbackUrl') as string | null
  const redirectTo = raw && raw.startsWith('/') ? raw : '/'

  try {
    await signIn('credentials', { email, password, redirectTo })
  } catch (error) {
    if (error instanceof CredentialsSignin && error.code === 'too_many_attempts') {
      return { error: 'Demasiados intentos. Espera 15 minutos y vuelve a probar.', email: typed }
    }
    if (error instanceof AuthError) {
      return { error: 'Correo o contraseña incorrectos.', email: typed }
    }
    throw error
  }
}
