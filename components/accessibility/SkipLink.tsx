import type { Lang } from '@/lib/lang'

export default function SkipLink({ lang }: { lang: Lang }) {
  return (
    <a href="#main-content" className="skip-link">
      {lang === 'en' ? 'Skip to main content' : 'Saltar al contenido principal'}
    </a>
  )
}
