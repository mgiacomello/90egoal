// Notifiche push: chi riceve cosa, e con quali parole. Funzioni pure, senza dipendenze:
// testate in scripts/game.test.ts. L'invio vero sta in app/api/push/send/route.ts.

export type Preferenza = 'tutti' | 'miei'

export interface Notifica {
  title: string
  body: string
  url: string
  tag: string
  icon?: string   // icona diversa da quella dell'app (solo percorsi sotto /icons/)
}

export const ICONA_GOL_TUO = '/icons/gol-tuo-192.png'

export interface PronosticoPush {
  minuti: number[]
  recupero: 'primo' | 'secondo' | null
}

export interface GolPush {
  schedinaId: number
  home: string
  away: string
  score: string        // "1-0"
  min: string          // "23'", "45+2'"
  base: number
  extra: number
  team: string
  scorer?: string      // "Lukaku 11", facoltativo
}

// Dove porta il tocco sulla notifica: il popup del gol, con quello che serve a disegnarlo
// anche senza rete (squadra, partita, minuto, marcatore, se è tuo).
export function linkGol(g: GolPush, preso: boolean): string {
  const q = new URLSearchParams({ gol: '1', s: String(g.schedinaId), h: g.home, a: g.away, t: g.team, m: g.min, sc: g.score })
  if (g.scorer) q.set('mk', g.scorer)
  if (preso) q.set('tuo', g.extra > 0 ? 'rec' : '1')
  return `/?${q.toString()}`
}

// Il gol "è tuo" se cade in uno dei tuoi minuti, o nel recupero del tempo che hai scelto.
export function golPreso(g: Pick<GolPush, 'base' | 'extra'>, p: PronosticoPush): boolean {
  if (g.extra === 0) return g.base >= 1 && g.base <= 90 && p.minuti.includes(g.base)
  if (g.base === 45) return p.recupero === 'primo'
  if (g.base === 90) return p.recupero === 'secondo'
  return false
}

// Notifica di gol per un giocatore. Null se non deve riceverla:
// - chi non ha giocato la schedina non riceve i gol (non gli dicono niente);
// - chi ha scelto "solo i miei" riceve solo i gol che gli portano punti.
export function messaggioGol(g: GolPush, p: PronosticoPush | undefined, pref: Preferenza): Notifica | null {
  if (!p) return null
  const preso = golPreso(g, p)
  if (pref === 'miei' && !preso) return null
  const partita = `${g.home} ${g.score} ${g.away}`
  const title = !preso
    ? `⚽ Gol al ${g.min}`
    : g.extra > 0
      ? `🎯 Gol nel recupero! ${g.min}`
      : `🎯 Il tuo ${g.base}' è uscito!`
  const chi = g.scorer ? `${g.scorer.replace(/\s+\d{1,2}$/, '')} (${g.team})` : g.team
  const body = `${partita} · segna ${chi}${preso && g.extra > 0 ? ' · bonus recupero' : ''}`
  return {
    title, body, url: linkGol(g, preso), tag: `gol-${g.schedinaId}-${g.home}-${g.min}-${g.team}`,
    // Il gol che ti dà punti arriva con la tessera arancio: si riconosce prima ancora di leggere.
    ...(preso ? { icon: ICONA_GOL_TUO } : {}),
  }
}

export interface RigaPunti {
  user_id: string
  totale: number
}

// Posizioni con i pari merito: 10, 8, 8, 5 → 1°, 2°, 2°, 4°.
export function posizioni(righe: RigaPunti[]): Map<string, number> {
  const ordinate = [...righe].sort((a, b) => b.totale - a.totale)
  const out = new Map<string, number>()
  ordinate.forEach((r, i) => {
    const prev = ordinate[i - 1]
    out.set(r.user_id, prev && prev.totale === r.totale ? out.get(prev.user_id)! : i + 1)
  })
  return out
}

// `gol` riassume la giornata in una riga ("27 gol, fascia più calda 76-90'"): se manca, resta l'invito ai dati.
export function messaggioFinale(schedinaId: number, nome: string, punti: number, pos: number, di: number, gol?: string): Notifica {
  return {
    title: `🏁 ${nome}: è finita`,
    body: `Hai fatto ${punti} ${punti === 1 ? 'punto' : 'punti'}, sei ${pos}° su ${di}. ${gol ? `${gol}. ` : ''}Guarda i dati della giornata.`,
    url: `/dati?g=${schedinaId}`,
    tag: `finale-${schedinaId}`,
  }
}

export function messaggioPromemoria(schedinaId: number, nome: string, ora: string): Notifica {
  return {
    title: `⏳ ${nome} chiude alle ${ora}`,
    body: 'Scegli i tuoi 13 minuti prima del calcio d’inizio.',
    url: `/schedine/${schedinaId}`,
    tag: `promemoria-${schedinaId}`,
  }
}
