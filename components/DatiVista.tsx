import Link from 'next/link'
import { ClassificaRow, MatchDetail, Risultato, Schedina } from '@/lib/types'
import Flag from '@/components/Flag'
import { IconChart } from '@/components/Icons'
import { computeGoalStats, computeTeamGoalStats, ETICHETTE_FASCE, lunediDi, migliori, primaUltima } from '@/lib/goalStats'
import { etichettaGiornata } from '@/lib/classifica'
import { nomeBreve } from '@/lib/teams'
import { localeDi, nomeSchedina, nomeTorneo, txDi, type Lingua } from '@/lib/lingua'

export type RigaDati = Pick<ClassificaRow, 'schedina_id' | 'user_id' | 'username' | 'totale'>

interface Props {
  schedine: Schedina[]          // tutte, in ordine di scadenza
  risultati: Risultato[]
  classifica: RigaDati[]
  params: { g?: string; vista?: string; tutte?: string }
  lingua: Lingua
}

// I dati del gioco: dove arrivano i gol, chi segna per prima e per ultima, chi ha giocato meglio.
// Tre viste: una giornata, la settimana, tutto il torneo. Si aggiorna da sola a ogni risultato.
export default function DatiVista({ schedine: tutte, risultati: rRaw, classifica: cRaw, params, lingua }: Props) {
  const tx = txDi(lingua)
  const loc = localeDi(lingua)
  const risultati = new Map(rRaw.map(r => [r.schedina_id, r]))

  // Il torneo in corso (quello dell'ultima schedina ancora in elenco), e le sue giornate con almeno un risultato.
  const corrente = [...tutte].reverse().find(s => s.attiva !== false) ?? tutte[tutte.length - 1]
  const torneo = corrente?.torneo ?? ''
  const giocate = tutte.filter(s => (s.torneo ?? '') === torneo && risultati.has(s.id)).sort((a, b) => b.deadline.localeCompare(a.deadline))
  const finita = (s: Schedina) => {
    const d = (risultati.get(s.id)?.dettagli ?? []) as MatchDetail[]
    return s.partite.length > 0 && d.filter(x => (x.stato ?? 'finita') === 'finita').length === s.partite.length
  }

  const giornata = giocate.find(s => String(s.id) === params.g) ?? null
  const vista: 'giornata' | 'settimana' | 'torneo' = giornata ? 'giornata' : params.vista === 'torneo' ? 'torneo' : 'settimana'
  // "La settimana" è l'ultima in cui si è giocato, da lunedì a domenica.
  const lunedi = giocate.length ? lunediDi(giocate[0].deadline) : null
  const nellaVista = vista === 'giornata' ? [giornata!] : vista === 'torneo' ? giocate : giocate.filter(s => lunediDi(s.deadline) === lunedi)
  const ids = new Set(nellaVista.map(s => s.id))
  const ris = nellaVista.map(s => risultati.get(s.id)!)

  const stats = computeGoalStats(ris)
  const squadre = computeTeamGoalStats(ris)
  const pu = primaUltima(ris)
  const top = migliori(cRaw.filter(r => ids.has(r.schedina_id)))
  const nomeDi = new Map(tutte.map(s => [s.id, s.nome]))
  const maxFascia = Math.max(1, ...stats.bands.map(b => b.count))
  const inCorso = nellaVista.some(s => !finita(s))

  const giorno = (iso: string) => new Date(iso).toLocaleDateString(loc, { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' })
  const domenica = lunedi ? new Date(new Date(`${lunedi}T12:00:00Z`).getTime() + 6 * 86400000).toISOString() : null
  const titolo = vista === 'giornata' ? nomeSchedina(nomeBreve(giornata!.nome), lingua)
    : vista === 'torneo' ? tx('Da inizio torneo', 'Since the start')
    : lunedi ? tx(`Settimana dal ${giorno(`${lunedi}T12:00:00Z`)} al ${giorno(domenica!)}`, `Week of ${giorno(`${lunedi}T12:00:00Z`)} to ${giorno(domenica!)}`) : tx('Questa settimana', 'This week')
  const scheda = 'seg-btn px-3 py-1.5 text-sm shrink-0'
  const mostraTutte = params.tutte === '1'

  return (
    <div className="animate-fade-up max-w-lg mx-auto">
      <div className="mb-5">
        <h1 className="font-display font-bold text-2xl sm:text-3xl">{tx('Dati', 'Stats')}</h1>
        <p className="text-sm text-[var(--muted)] mt-1">{torneo ? `${nomeTorneo(torneo, lingua)} · ` : ''}{tx('dove arrivano i gol, giornata dopo giornata.', 'where the goals come, matchday after matchday.')}</p>
      </div>

      {giocate.length === 0 ? (
        <div className="glass rounded-2xl py-16 text-center">
          <IconChart size={36} className="inline-block text-[var(--accent)] mb-4" strokeWidth={1.6} />
          <p className="text-[var(--muted)]">{tx('Ancora nessuna partita giocata.', 'No matches played yet.')}<br />{tx('I dati arrivano con i primi gol.', 'Stats arrive with the first goals.')}</p>
        </div>
      ) : (
        <>
          {/* Vista: settimana, torneo, o una giornata */}
          <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 mb-4">
            <Link href="/dati" scroll={false} className={`${scheda} ${vista === 'settimana' ? 'is-active' : ''}`}>{tx('Settimana', 'Week')}</Link>
            <Link href="/dati?vista=torneo" scroll={false} className={`${scheda} ${vista === 'torneo' ? 'is-active' : ''}`}>{tx('Da inizio torneo', 'Since the start')}</Link>
            {giocate.slice(0, 12).map(s => (
              <Link key={s.id} href={`/dati?g=${s.id}`} scroll={false} className={`${scheda} ${giornata?.id === s.id ? 'is-active' : ''}`}>{etichettaGiornata(nomeBreve(s.nome), false, lingua)}</Link>
            ))}
          </div>

          <div className="glass rounded-2xl p-5 mb-4">
            <h2 className="font-display font-bold text-lg leading-tight">{titolo}</h2>
            <p className="text-xs text-[var(--muted)] mt-1">
              {vista !== 'giornata' && `${nellaVista.length} ${nellaVista.length === 1 ? tx('schedina', 'ticket') : tx('schedine', 'tickets')} · `}
              {stats.matches} {stats.matches === 1 ? tx('partita', 'match') : tx('partite', 'matches')}
              {inCorso && <span className="text-[var(--danger)]"> · {tx('si gioca ancora: dati parziali', 'still in play: partial data')}</span>}
            </p>
            <div className="grid grid-cols-3 gap-3 mt-4">
              <Numero n={stats.totalGoals} l={tx('gol', stats.totalGoals === 1 ? 'goal' : 'goals')} />
              <Numero n={stats.avgPerMatch} l={tx('a partita', 'per match')} />
              <Numero n={stats.hottest?.label ?? '—'} l={tx('fascia più calda', 'hottest spell')} />
            </div>
          </div>

          {stats.totalGoals === 0 ? (
            <p className="text-sm text-[var(--muted)] text-center py-8">{tx('Nessun gol, per ora.', 'No goals so far.')}</p>
          ) : (
            <>
              {/* Fasce di 15 minuti */}
              <section className="glass rounded-2xl p-5 mb-4">
                <h3 className="font-semibold mb-0.5">{tx('Quando si segna', 'When goals come')}</h3>
                <p className="text-xs text-[var(--muted)] mb-4">{tx('Quota dei gol in ogni quarto d\'ora, sui gol dall\'1\' al 90\'.', 'Share of goals in each quarter-hour, out of goals from 1\' to 90\'.')}</p>
                <div className="space-y-2">
                  {stats.bands.map(b => (
                    <div key={b.label} className="flex items-center gap-3">
                      <span className="text-xs text-[var(--muted)] w-12 shrink-0 tabular-nums">{b.label}</span>
                      <div className="flex-1 h-3 rounded-full bg-[var(--surface-2)] overflow-hidden">
                        <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${(b.count / maxFascia) * 100}%`, minWidth: b.count > 0 ? 6 : 0 }} />
                      </div>
                      <span className="text-xs text-[var(--ink)] w-16 text-right tabular-nums shrink-0">{b.pct}% <span className="text-[var(--muted)]">· {b.count}</span></span>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="rounded-xl bg-[var(--surface-2)] border border-[var(--line)] px-3 py-2.5">
                    <div className="text-[11px] text-[var(--muted)]">{tx('Recupero 1° tempo', 'Stoppage time, 1st half')}</div>
                    <div className="font-num font-semibold text-xl tabular-nums">{stats.recupero1} <span className="text-xs font-normal text-[var(--muted)]">{tx('gol', stats.recupero1 === 1 ? 'goal' : 'goals')}</span></div>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-2)] border border-[var(--line)] px-3 py-2.5">
                    <div className="text-[11px] text-[var(--muted)]">{tx('Recupero 2° tempo', 'Stoppage time, 2nd half')}</div>
                    <div className="font-num font-semibold text-xl tabular-nums">{stats.recupero2} <span className="text-xs font-normal text-[var(--muted)]">{tx('gol', stats.recupero2 === 1 ? 'goal' : 'goals')}</span></div>
                  </div>
                </div>
                <p className="text-xs text-[var(--muted)] mt-3">{tx(`Nel recupero è arrivato il ${stats.recuperoPct}% di tutti i gol.`, `${stats.recuperoPct}% of all goals came in stoppage time.`)}</p>
                {stats.topMinutes.length > 0 && (
                  <div className="mt-4">
                    <div className="text-xs text-[var(--muted)] mb-1.5">{tx('Minuti usciti più spesso', 'Minutes that came up most')}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {stats.topMinutes.map(t => (
                        <span key={t.m} className="tag-static px-2 py-0.5 text-[11px]">{t.m}&apos; <span className="text-[var(--muted)]">×{t.count}</span></span>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Prima e ultima squadra a segnare */}
              {pu.length > 0 && (
                <section className="glass rounded-2xl p-5 mb-4">
                  <h3 className="font-semibold mb-0.5">{tx('Prima e ultima squadra a segnare', 'First and last team to score')}</h3>
                  <p className="text-xs text-[var(--muted)] mb-3">{tx('Nei 90 minuti, in ordine di orario. Vale per i bonus squadra.', 'Within the 90 minutes, in order of real time. Counts for the team bonuses.')}</p>
                  {vista === 'giornata' ? (
                    <div className="grid grid-cols-2 gap-3">
                      {([['prima', tx('Prima', 'First')], ['ultima', tx('Ultima', 'Last')]] as const).map(([k, etichetta]) => {
                        const t = pu.find(x => x[k] > 0)
                        return (
                          <div key={k} className="rounded-xl bg-[var(--surface-2)] border border-[var(--line)] px-3 py-2.5">
                            <div className="text-[11px] text-[var(--muted)] mb-1">{etichetta}</div>
                            {t ? <div className="flex items-center gap-2 font-medium text-sm"><Flag team={t.team} w={40} className="w-5 h-3.5 shrink-0" /><span className="truncate">{t.team}</span></div> : <div className="text-sm text-[var(--muted)]">—</div>}
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {pu.slice(0, 8).map(t => (
                        <div key={t.team} className="flex items-center gap-2 text-sm">
                          <Flag team={t.team} w={40} className="w-5 h-3.5 shrink-0" />
                          <span className="font-medium truncate">{t.team}</span>
                          <span className="text-xs text-[var(--muted)] ml-auto shrink-0 tabular-nums">{tx('prima', 'first')} ×{t.prima} · {tx('ultima', 'last')} ×{t.ultima}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Le tre migliori prestazioni */}
              {top.length > 0 && (
                <section className="glass rounded-2xl p-5 mb-4">
                  <h3 className="font-semibold mb-0.5">{tx('Le migliori prestazioni', 'Top performances')}</h3>
                  <p className="text-xs text-[var(--muted)] mb-3">{vista === 'giornata' ? tx('I punteggi più alti di questa schedina.', 'The highest scores on this ticket.') : tx('I punteggi più alti su una singola schedina.', 'The highest scores on a single ticket.')}</p>
                  <ol className="space-y-1.5">
                    {top.map((r, i) => (
                      <li key={`${r.user_id}-${r.schedina_id}`} className="flex items-center gap-3 text-sm">
                        <span className="font-num text-[var(--muted)] w-5 tabular-nums">{i > 0 && top[i - 1].totale === r.totale ? '=' : `${i + 1}°`}</span>
                        <span className="font-medium truncate">{r.username}</span>
                        {vista !== 'giornata' && <span className="text-xs text-[var(--muted)] truncate">{etichettaGiornata(nomeBreve(nomeDi.get(r.schedina_id) ?? ''), false, lingua)}</span>}
                        <span className="font-num font-semibold ml-auto shrink-0 tabular-nums">{r.totale} <span className="text-xs font-normal text-[var(--muted)]">{tx('pt', 'pts')}</span></span>
                      </li>
                    ))}
                  </ol>
                  <Link href={giornata ? `/classifica?g=${giornata.id}` : '/classifica'} className="inline-block text-xs text-[var(--accent)] mt-3">{tx('Classifica completa →', 'Full standings →')}</Link>
                </section>
              )}

              {/* Gol per squadra, con le fasce */}
              {squadre.length > 0 && (
                <section className="glass rounded-2xl p-5 mb-4">
                  <h3 className="font-semibold mb-0.5">{tx('Gol per squadra', 'Goals by team')}</h3>
                  <p className="text-xs text-[var(--muted)] mb-3">{tx('Quanti, e in quale quarto d\'ora: la colonna 30\' conta i gol dal 16\' al 30\'. L\'ultima sono i gol nel recupero.', 'How many, and in which quarter-hour: column 30\' counts goals from 16\' to 30\'. The last one is stoppage-time goals.')}</p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs tabular-nums">
                      <thead>
                        <tr className="text-[var(--muted)]">
                          <th className="text-left font-normal pb-2">{tx('Squadra', 'Team')}</th>
                          <th className="font-normal pb-2 w-7">{tx('Gol', 'Gls')}</th>
                          {ETICHETTE_FASCE.map(f => <th key={f} className="font-normal pb-2 w-6">{f.split('-')[1]}</th>)}
                          <th className="font-normal pb-2 w-7">{tx('Rec.', 'ST')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(mostraTutte ? squadre : squadre.slice(0, 12)).map(t => (
                          <tr key={t.team} className="border-t border-[var(--line)]">
                            <td className="py-1.5 pr-2"><span className="flex items-center gap-2 text-sm"><Flag team={t.team} w={40} className="w-5 h-3.5 shrink-0" /><span className="truncate max-w-[6.5rem]">{t.team}</span></span></td>
                            <td className="text-center font-semibold text-sm">{t.count}</td>
                            {t.bands.map((n, i) => <td key={i} className={`text-center ${n ? 'text-[var(--ink)]' : 'text-[var(--line)]'}`}>{n || '·'}</td>)}
                            <td className={`text-center ${t.recupero ? 'text-[var(--gold)]' : 'text-[var(--line)]'}`}>{t.recupero || '·'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!mostraTutte && squadre.length > 12 && (
                    <Link href={`/dati?${giornata ? `g=${giornata.id}&` : vista === 'torneo' ? 'vista=torneo&' : ''}tutte=1`} scroll={false} className="inline-block text-xs text-[var(--accent)] mt-3">{tx(`Tutte le ${squadre.length} squadre →`, `All ${squadre.length} teams →`)}</Link>
                  )}
                </section>
              )}
            </>
          )}
          <p className="text-[11px] text-[var(--muted)] text-center mt-6">{tx('I dati si aggiornano da soli a ogni risultato.', 'Stats update automatically with every result.')}</p>
        </>
      )}
    </div>
  )
}

function Numero({ n, l }: { n: number | string; l: string }) {
  return (
    <div>
      <div className="font-num font-semibold text-2xl tabular-nums leading-none">{n}</div>
      <div className="text-[11px] text-[var(--muted)] mt-1">{l}</div>
    </div>
  )
}
