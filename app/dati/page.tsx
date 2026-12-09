import { createClient } from '@/lib/supabase/server'
import { Risultato, Schedina } from '@/lib/types'
import DatiVista, { type RigaDati } from '@/components/DatiVista'
import { linguaServer } from '@/lib/lingua.server'

export default async function DatiPage({ searchParams }: { searchParams: Promise<{ g?: string; vista?: string; tutte?: string }> }) {
  const supabase = await createClient()
  const [params, lingua] = await Promise.all([searchParams, linguaServer()])
  const [{ data: schedine }, { data: risultati }, { data: classifica }] = await Promise.all([
    supabase.from('schedine').select('*').order('deadline'),
    supabase.from('risultati').select('*'),
    supabase.from('classifica').select('schedina_id, user_id, username, totale'),
  ])
  return (
    <DatiVista
      schedine={(schedine ?? []) as Schedina[]}
      risultati={(risultati ?? []) as Risultato[]}
      classifica={(classifica ?? []) as RigaDati[]}
      params={params}
      lingua={lingua}
    />
  )
}
