// Content-Security-Policy del sitio. La pone proxy.ts en cada respuesta.
//
// Las páginas de la app usan un nonce nuevo en cada petición: Next.js lo lee
// de la cabecera CSP de la petición y se lo pone a sus propios <script> (los
// del runtime, los chunks y los datos de hidratación en línea). Con
// 'strict-dynamic', los chunks que cargan esos scripts también se permiten.
// Así script-src no necesita 'unsafe-inline' y un <script> inyectado por un
// atacante no se ejecuta. Requisito: todas las páginas se generan en cada
// petición (ver `connection()` en app/layout.tsx); una página prerenderizada
// no lleva el nonce y sus scripts se bloquearían.
//
// Los juegos en HTML estático de public/games (Breakout y Mazmorra Oscura) no
// pasan por React y no pueden llevar nonce: usan una política sin él, que solo
// admite scripts del propio sitio. Por eso no pueden tener <script> en línea
// ni atributos onclick=…; su código va en archivos .js aparte.
//
// style-src mantiene 'unsafe-inline': la app usa atributos style={…}, que un
// nonce no cubre (y con un nonce en style-src el navegador ignoraría
// 'unsafe-inline'). La app no carga nada de terceros.

const isDev = process.env.NODE_ENV === 'development'

function policy(scriptSrc: string): string {
  return [
    "default-src 'self'",
    // En desarrollo React usa eval para reconstruir las pilas de error.
    `script-src ${scriptSrc}${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    // data: y blob: los usan los juegos (imágenes generadas, audio).
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' data: blob:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
}

/** Nonce aleatorio de 128 bits en base64, uno por petición. */
export function createNonce(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return btoa(String.fromCharCode(...bytes))
}

/** Política de las páginas de la app (React/Next.js). */
export function appCsp(nonce: string): string {
  return policy(`'self' 'nonce-${nonce}' 'strict-dynamic'`)
}

/** Política de los juegos en HTML estático: solo scripts del propio sitio. */
export const STATIC_CSP = policy("'self'")
