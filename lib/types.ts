export interface Partita {
  home: string
  away: string
  date: string            // "2026-10-17"
  venue?: string
  ora?: string | null     // "14:30", ora di Roma
  competizione?: string | null  // "Serie A", "Serie B", "Serie C"…
}

export type Fase = 'gironi' | 'eliminazione' | 'campionato'

export interface Schedina {
  id: number
  nome: string
  deadline: string
  partite: Partita[]
  attiva: boolean
  fase?: Fase
  torneo?: string
  created_at: string
}

export interface Pronostico {
  id: string
  user_id: string
  schedina_id: number
  minuti: number[]
  recupero: 'primo' | 'secondo' | null
  first_goal: string | null
  last_goal: string | null
  extra_time?: boolean | null
  submitted_at: string
}

export interface GoalScored {
  min: string        // es. "67'" o "90+2'"
  team: string       // squadra che ha segnato (autogol → squadra che ne beneficia)
  scorer?: string    // marcatore, facoltativo: "Lukaku 11" (il numero va sulla schiena della statuina)
}

export interface MatchDetail {
  home: string
  away: string
  score: string          // es. "2-0"
  minuti: string[]       // es. ["9'", "45+5'", "67'"] — retrocompatibilità/display rapido
  gol?: GoalScored[]     // marcatore per gol (per analisi per-squadra); assente sui dati vecchi
  stato?: 'da_giocare' | 'in_corso' | 'finita'  // modalità live; assente sui dati vecchi = finita
  manuale?: boolean      // corretta a mano dall'admin: i risultati automatici non la toccano
}

export interface Risultato {
  id: number
  schedina_id: number
  minuti_gol: number[]
  recupero: 'primo' | 'secondo' | 'entrambi' | 'nessuno'
  first_goal_team: string | null
  last_goal_team: string | null
  minuto_primo_gol?: number | null   // primo gol fra 1' e 90' in ordine di orario: quel minuto vale 2
  minuto_ultimo_gol?: number | null  // non più usato (valeva doppio fino a ottobre 2026)
  extra_time?: boolean | null
  note: string | null
  dettagli?: MatchDetail[]
}

export interface ClassificaRow {
  schedina_id: number
  user_id: string
  username: string
  full_name: string
  punti_minuti: number
  punti_recupero: number
  punti_bonus: number
  totale: number
  minuti_azzeccati?: number[]
  punti_doppi?: number   // punto extra dal minuto del primo gol (vale 2)
}

export interface Profile {
  id: string
  username: string
  full_name: string
  is_admin: boolean
  email?: string | null
  created_at?: string
  dimostrativo?: boolean   // account finto di riempimento: fuori dalle statistiche dell'admin
}

export interface ActivitySummary {
  user_id: string
  minuti_attivi: number
  primo_accesso: string
  ultimo_accesso: string
  giorni_attivi: number
}

export interface TimingSummary {
  event: string
  campioni: number
  media_sec: number
  mediana_sec: number
  min_sec: number
  max_sec: number
}

export interface SectionTime {
  sezione: string
  minuti_totali: number
  utenti: number
}
