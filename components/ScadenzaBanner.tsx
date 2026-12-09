'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { fraseScadenza } from '@/components/Countdown'
import { useLingua, useTx } from '@/components/Lingua'
import { nomeSchedina } from '@/lib/lingua'
import { nomeBreve } from '@/lib/teams'
import { IconClock } from '@/components/Icons'

interface Prossima { id: number; nome: string; deadline: string; altre: number }

// Su quali pagine non serve: Oggi e Schedine mostrano già le scadenze, e mentre si compila
// una schedina (o si entra, o si lavora dal pannello admin) il banner sarebbe solo d'intralcio.
const NASCOSTO = (p: string) => p === '/' || p.startsWith('/schedine') || p.startsWith('/auth') || p.startsWith('/admin') || p.startsWith('/prova') || p === '/privacy'

// La prossima schedina aperta che non hai ancora giocato, ricordata in cima alla pagina.
// Si può chiudere: non torna fino alla schedina successiva.
export default function ScadenzaBanner() {
  const pathname = usePathname() ?? '/'
  const tx = useTx()
  const lingua = useLingua()
  const [prossima, setProssima] = useState<Prossima | null>(null)
  const [now, setNow] = useState<number | null>(null)
  const nascosto = NASCOSTO(pathname)

  useEffect(() => {
    if (nascosto) return
    let vivo = true
    ;(async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const [{ data: schedine }, { data: miei }] = await Promise.all([
        supabase.from('schedine').select('id, nome, deadline, attiva').gt('deadline', new Date().toISOString()).order('deadline'),
        supabase.from('pronostici').select('schedina_id').eq('user_id', user.id),
      ])
      const giocate = new Set((miei ?? []).map(p => p.schedina_id))
      const daGiocare = (schedine ?? []).filter(s => s.attiva !== false && !giocate.has(s.id))
      if (!vivo || daGiocare.length === 0) return
      let chiusa: string | null = null
      try { chiusa = sessionStorage.getItem('scadenza-chiusa') } catch { /* senza memoria si mostra e basta */ }
      const s = daGiocare[0]
      if (chiusa === String(s.id)) return
      // Quante altre chiudono nello stesso giro (entro due giorni dalla prima).
      const altre = daGiocare.filter(x => x.id !== s.id && Date.parse(x.deadline) - Date.parse(s.deadline) < 2 * 86400000).length
      setProssima({ id: s.id, nome: s.nome, deadline: s.deadline, altre })
      setNow(Date.now())
    })()
    return () => { vivo = false }
  }, [nascosto, pathname])

  useEffect(() => {
    if (!prossima) return
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [prossima])

  if (nascosto || !prossima || now == null) return null
  const { testo, urgente, scaduta } = fraseScadenza(prossima.deadline, now, lingua)
  if (scaduta) return null

  function chiudi() {
    try { sessionStorage.setItem('scadenza-chiusa', String(prossima!.id)) } catch { /* ignora */ }
    setProssima(null)
  }

  return (
    <div className="max-w-md mx-auto w-full px-4 pt-3">
      <div className={`glass rounded-xl pl-3 pr-1 py-2 flex items-center gap-2 text-sm ${urgente ? 'border-[var(--accent)]' : ''}`}>
        <IconClock size={16} className={`shrink-0 ${urgente ? 'text-[var(--accent)]' : 'text-[var(--muted)]'}`} />
        <Link href={`/schedine/${prossima.id}`} className="min-w-0 flex-1">
          <span className="block font-medium truncate">{nomeSchedina(nomeBreve(prossima.nome), lingua)}{prossima.altre > 0 && <span className="text-[var(--muted)] font-normal"> {tx(`e altre ${prossima.altre}`, `and ${prossima.altre} more`)}</span>}</span>
          <span className={`block text-xs ${urgente ? 'text-[var(--accent-soft)]' : 'text-[var(--muted)]'}`}>{testo} · {tx('non l\'hai ancora giocata', 'you haven\'t played it yet')}</span>
        </Link>
        <Link href={`/schedine/${prossima.id}`} className="shrink-0 text-xs font-semibold text-[var(--accent-soft)] px-2 py-2">{tx('Gioca →', 'Play →')}</Link>
        <button type="button" onClick={chiudi} aria-label={tx('Chiudi il promemoria', 'Dismiss reminder')} className="shrink-0 text-[var(--muted)] px-2 py-2 text-base leading-none">×</button>
      </div>
    </div>
  )
}
