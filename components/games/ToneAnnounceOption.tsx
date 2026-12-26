'use client'

import { useId } from 'react'
import { useLang } from '@/lib/lang'
import { setAnnounceTones, useAnnounceTones } from '@/lib/tone-announce'

const TEXT = {
  es: {
    label: 'Anunciar cada tono',
    hint: 'Si la desmarcas, el lector de pantalla calla mientras suena la secuencia: solo oyes los tonos.',
  },
  en: {
    label: 'Announce each tone',
    hint: 'If you uncheck this, your screen reader stays quiet while the sequence plays: you only hear the tones.',
  },
}

export default function ToneAnnounceOption() {
  const t = TEXT[useLang()]
  const announce = useAnnounceTones()
  const hintId = useId()

  return (
    <div className="max-w-md mx-auto text-left">
      <label className="inline-flex items-center gap-3 min-h-11 cursor-pointer">
        <input
          type="checkbox"
          checked={announce}
          onChange={(e) => setAnnounceTones(e.target.checked)}
          aria-describedby={hintId}
          className="w-5 h-5 accent-[#ffd700]"
        />
        {t.label}
      </label>
      <p id={hintId} className="text-sm text-[#999]">{t.hint}</p>
    </div>
  )
}
