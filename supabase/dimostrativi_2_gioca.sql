-- ============================================================
-- 90 & Goal — Account dimostrativi · PASSO 2: farli giocare il campionato
-- Esegui nel SQL Editor di Supabase DOPO il passo 1 (e dopo aver controllato l'elenco).
-- Si può rilanciare: chi ha già una schedina non viene toccato (una sola per giornata).
--
-- Cosa fa: per ogni account dimostrativo inserisce i pronostici
--   · delle giornate già giocate del torneo 'Campionati italiani 2026/27' (quelle con un risultato);
--   · delle giornate aperte adesso (scadenza futura).
-- Restano fuori le schedine senza risultato e già scadute (le vecchie prove).
--
-- Come gioca ciascuno:
--   · non tutte le giornate: ognuno ha la sua costanza (fra il 55% e il 90% circa);
--   · 13 minuti a caso, con le preferenze tipiche di chi gioca (cifre tonde, finali di tempo);
--   · recupero, prima e ultima squadra: a volte sì, a volte saltati, come fanno i giocatori veri;
--   · orario d'invio fra 4 giorni prima e pochi minuti prima della scadenza, più fitto
--     nelle ultime ore, mai di notte e mai nel futuro.
--
-- ⚠️ I pronostici sono estratti SENZA guardare i risultati: questo script non legge
--    i gol. I dimostrativi fanno quindi i punti di un giocatore medio e non tolgono
--    il posto a nessuno "sapendo già com'è finita".
--
-- Per tornare indietro (toglie solo le giocate dei dimostrativi in questo torneo):
--   delete from public.pronostici pr using public.profiles p, public.schedine s
--   where p.id = pr.user_id and p.dimostrativo and s.id = pr.schedina_id
--     and s.torneo = 'Campionati italiani 2026/27';
-- ============================================================

with giornate as (
  select s.id, s.deadline, s.created_at, s.partite
  from public.schedine s
  where s.torneo = 'Campionati italiani 2026/27'
    and (
      exists (select 1 from public.risultati r where r.schedina_id = s.id)      -- già giocate
      or (s.deadline > now() and s.attiva is not false)                          -- aperte adesso
    )
),
finti as (
  -- costanza personale, stabile a ogni rilancio (dipende solo dall'id)
  select p.id as user_id,
    0.55 + 0.35 * (abs(hashtext(p.id::text)) % 1000) / 1000.0 as costanza
  from public.profiles p
  where p.dimostrativo
),
coppie as (
  select f.user_id, g.id as schedina_id, g.deadline, g.created_at, g.partite,
    random() as d_rec, random() as d_prima, random() as d_ultima, random() as d_anticipo, random() as d_minuti
  from finti f cross join giornate g
  -- gioca o salta: deciso una volta per tutte, così rilanciare lo script non cambia niente
  where (abs(hashtext(f.user_id::text || ':' || g.id)) % 1000) / 1000.0 < f.costanza
    and not exists (select 1 from public.pronostici pr where pr.user_id = f.user_id and pr.schedina_id = g.id)
),
giocate as (
  select c.*,
    -- 13 minuti diversi fra 1 e 90, estrazione pesata
    (select array_agg(m order by m) from (
       select m from generate_series(1, 90) m
       order by power(random(), 1.0 / (case
         when m in (45, 90) then 2.6
         when m % 10 = 0 then 1.9
         when m % 5 = 0 then 1.5
         when m >= 80 or m between 40 and 44 then 1.4
         when m <= 9 then 0.8
         else 1.0 end)) desc,
         c.user_id, c.schedina_id            -- lega l'estrazione alla riga: una diversa per ogni giocata
       limit 13) x) as minuti,
    case when c.d_rec < 0.28 then null when c.d_rec < 0.74 then 'secondo' else 'primo' end as recupero,
    case when c.d_prima < 0.72 then
      (select case when random() < 0.6 then e->>'home' else e->>'away' end
         from jsonb_array_elements(c.partite) e order by random(), c.user_id limit 1) end as first_goal,
    case when c.d_ultima < 0.66 then
      (select case when random() < 0.5 then e->>'home' else e->>'away' end
         from jsonb_array_elements(c.partite) e order by random(), c.schedina_id limit 1) end as last_goal,
    -- quanto prima della scadenza: il più delle volte nelle ultime ore
    least(c.deadline, now()) - interval '3 minutes'
      - make_interval(secs => (power(c.d_anticipo, 2.4) * 4 * 86400)::int + (c.d_minuti * 2400)::int) as quando
  from coppie c
),
orari as (
  select g.*,
    -- di notte (1–7, ora di Roma) non gioca quasi nessuno: si sposta alla sera prima (20–24)
    case when extract(hour from g.quando at time zone 'Europe/Rome') between 1 and 6
         then g.quando - make_interval(hours => extract(hour from g.quando at time zone 'Europe/Rome')::int + 1
                                                 + (abs(hashtext(g.user_id::text || g.schedina_id)) % 4))
         else g.quando end as inviato
  from giocate g
)
insert into public.pronostici (user_id, schedina_id, minuti, recupero, first_goal, last_goal, extra_time, submitted_at)
select user_id, schedina_id, minuti, recupero, first_goal, last_goal, null,
  greatest(inviato, created_at + interval '10 minutes')
from orari
on conflict (user_id, schedina_id) do nothing;

-- Riepilogo: per ogni giornata, quante giocate vere e quante dimostrative.
select s.id, s.nome,
  count(*) filter (where not p.dimostrativo) as giocate_vere,
  count(*) filter (where p.dimostrativo) as giocate_dimostrative,
  min(pr.submitted_at) filter (where p.dimostrativo) as prima_dimostrativa,
  max(pr.submitted_at) filter (where p.dimostrativo) as ultima_dimostrativa
from public.schedine s
  join public.pronostici pr on pr.schedina_id = s.id
  join public.profiles p on p.id = pr.user_id
where s.torneo = 'Campionati italiani 2026/27'
group by s.id, s.nome
order by s.id;
