import type { Risultato, MatchDetail } from './types.ts'

export interface GoalBand {
  label: string
  count: number
  pct: number
}

export interface GoalStats {
  matches: number
  totalGoals: number
  avgPerMatch: number
  bands: GoalBand[]         // fasce di minuti regolari (6 × 15')
  hottest: GoalBand | null  // fascia più calda
  recupero1: number         // gol nel recupero 1° tempo
  recupero2: number         // gol nel recupero 2° tempo
  recuperoPct: number       // % gol nel recupero sul totale
  topMinutes: { m: number; count: number }[]
  perMinute: number[]       // indice 1–90: quanti gol in quel minuto (0 non usato)
  maxPerMinute: number
}

export interface TeamGoalStats {
  team: string
  count: number
  hottest: string | null   // fascia in cui segna più spesso
  bands: number[]          // gol per fascia di 15' (sei valori, recupero escluso)
  recupero: number         // gol nel recupero
}

const BANDS: [number, number, string][] = [
  [1, 15, "1-15'"],
  [16, 30, "16-30'"],
  [31, 45, "31-45'"],
  [46, 60, "46-60'"],
  [61, 75, "61-75'"],
  [76, 90, "76-90'"],
]

// Calcola la distribuzione dei gol dai risultati (tutte le partite giocate del torneo).
// I minuti nei dettagli sono stringhe: "39'", "45+3'" (recupero 1°T), "90+2'" (recupero 2°T).
export function computeGoalStats(risultati: Risultato[]): GoalStats {
  const bandCounts = new Array(BANDS.length).fill(0)
  const minuteCounts = new Map<number, number>()
  let rec1 = 0, rec2 = 0, total = 0, matches = 0

  for (const r of risultati) {
    const dett = (r.dettagli as MatchDetail[] | undefined) ?? []
    for (const d of dett) {
      matches++
      for (const raw of d.minuti) {
        const s = String(raw).replace(/['\s]/g, '')
        if (s.includes('+')) {
          total++
          const base = parseInt(s.split('+')[0], 10)
          if (base <= 45) rec1++; else rec2++
          continue // il recupero non è un minuto pronosticabile (bonus a parte)
        }
        const m = parseInt(s, 10)
        if (isNaN(m) || m < 1 || m > 90) continue
        total++
        minuteCounts.set(m, (minuteCounts.get(m) ?? 0) + 1)
        const bi = BANDS.findIndex(([a, b]) => m >= a && m <= b)
        if (bi >= 0) bandCounts[bi]++
      }
    }
  }

  const regularTotal = bandCounts.reduce((a: number, b: number) => a + b, 0) || 1
  const bands: GoalBand[] = BANDS.map(([, , label], i) => ({
    label,
    count: bandCounts[i],
    pct: Math.round((bandCounts[i] / regularTotal) * 100),
  }))
  const hottest = bands.reduce<GoalBand | null>((best, b) => (!best || b.count > best.count ? b : best), null)
  const topMinutes = [...minuteCounts.entries()]
    .map(([m, count]) => ({ m, count }))
    .sort((a, b) => b.count - a.count || a.m - b.m)
    .slice(0, 6)

  return {
    matches,
    totalGoals: total,
    avgPerMatch: matches ? Math.round((total / matches) * 10) / 10 : 0,
    bands,
    hottest: hottest && hottest.count > 0 ? hottest : null,
    recupero1: rec1,
    recupero2: rec2,
    recuperoPct: total ? Math.round(((rec1 + rec2) / total) * 100) : 0,
    topMinutes,
    perMinute: Array.from({ length: 91 }, (_, m) => minuteCounts.get(m) ?? 0),
    maxPerMinute: Math.max(0, ...minuteCounts.values()),
  }
}

// Quanto è "caldo" un minuto, da 0 a 3, rispetto al minuto più frequente.
// Serve alla griglia della schedina: una barretta dentro la casella, niente spazio in più.
export function caloreMinuto(stats: GoalStats, m: number): 0 | 1 | 2 | 3 {
  const c = stats.perMinute[m] ?? 0
  if (!c || !stats.maxPerMinute) return 0
  const r = c / stats.maxPerMinute
  return r > 0.66 ? 3 : r > 0.33 ? 2 : 1
}

// Analisi per-squadra: usa il marcatore per gol (campo `gol`), quando presente.
export function computeTeamGoalStats(risultati: Risultato[]): TeamGoalStats[] {
  const perTeam = new Map<string, { bands: number[]; recupero: number; count: number }>()
  for (const r of risultati) {
    const dett = (r.dettagli as MatchDetail[] | undefined) ?? []
    for (const d of dett) {
      if (!d.gol || d.gol.length === 0) continue
      for (const g of d.gol) {
        const t = perTeam.get(g.team) ?? { bands: new Array(BANDS.length).fill(0), recupero: 0, count: 0 }
        t.count++
        const s = String(g.min).replace(/['\s]/g, '')
        if (s.includes('+')) t.recupero++
        else {
          const m = parseInt(s, 10)
          const bi = BANDS.findIndex(([a, b]) => m >= a && m <= b)
          if (bi >= 0) t.bands[bi]++
        }
        perTeam.set(g.team, t)
      }
    }
  }
  return [...perTeam.entries()]
    .map(([team, t]) => {
      const maxi = t.bands.indexOf(Math.max(...t.bands))
      return {
        team,
        count: t.count,
        hottest: t.bands[maxi] > 0 ? BANDS[maxi][2] : null,
        bands: t.bands,
        recupero: t.recupero,
      }
    })
    .sort((a, b) => b.count - a.count || a.team.localeCompare(b.team))
}

export const ETICHETTE_FASCE = BANDS.map(b => b[2])

export interface PrimaUltima {
  team: string
  prima: number    // giornate in cui ha segnato il primo gol
  ultima: number   // giornate in cui ha segnato l'ultimo
}

// Chi segna per prima e per ultima: una giornata sola dà una squadra per parte,
// più giornate insieme danno la conta. Ordinate per quante volte compaiono.
export function primaUltima(risultati: Pick<Risultato, 'first_goal_team' | 'last_goal_team'>[]): PrimaUltima[] {
  const m = new Map<string, PrimaUltima>()
  const di = (team: string) => m.get(team) ?? m.set(team, { team, prima: 0, ultima: 0 }).get(team)!
  for (const r of risultati) {
    if (r.first_goal_team) di(r.first_goal_team).prima++
    if (r.last_goal_team) di(r.last_goal_team).ultima++
  }
  return [...m.values()].sort((a, b) => (b.prima + b.ultima) - (a.prima + a.ultima) || a.team.localeCompare(b.team))
}

export interface Prestazione {
  user_id: string
  username: string
  totale: number
  schedina_id: number
}

// Le migliori prestazioni su una singola schedina: i primi `quanti`, e chi è a pari punti
// con l'ultimo di loro (tre podi non si negano a nessuno).
export function migliori<T extends { totale: number; username: string }>(righe: T[], quanti = 3): T[] {
  const ord = [...righe].sort((a, b) => b.totale - a.totale || a.username.localeCompare(b.username))
  if (ord.length <= quanti) return ord
  const soglia = ord[quanti - 1].totale
  return ord.filter((r, i) => i < quanti || r.totale === soglia).slice(0, quanti + 3)
}

// Lunedì (ora di Roma) della settimana in cui cade un istante, come "2026-12-07".
export function lunediDi(iso: string): string {
  const roma = new Date(new Date(iso).toLocaleString('en-US', { timeZone: 'Europe/Rome' }))
  const giorno = (roma.getDay() + 6) % 7
  roma.setDate(roma.getDate() - giorno)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${roma.getFullYear()}-${p(roma.getMonth() + 1)}-${p(roma.getDate())}`
}
