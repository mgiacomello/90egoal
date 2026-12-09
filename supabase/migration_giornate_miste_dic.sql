-- ============================================================
-- 90 & Goal — Giornate miste del 12, 13, 19 e 20 dicembre 2026
-- Dal documento di Max del 5 dicembre: una schedina per giorno, con partite di
-- Serie A, B e C insieme. Prendono il posto delle sei schedine per serie di quei
-- due fine settimana (Serie A 15ª e 16ª, Serie B 17ª e 18ª, Serie C 18ª e 19ª).
-- Partite e orari controllati una per una sul calendario (9 dicembre 2026).
-- Scadenza = primo calcio d'inizio del giorno, in UTC.
--
-- Esegui UNA VOLTA nel SQL Editor di Supabase. Si può rilanciare senza danni.
--
-- Non si cancella niente: le sei schedine sostituite vengono solo ARCHIVIATE
-- (attiva = false). Restano nell'Archivio del sito, in sola lettura, con i pronostici
-- già inviati; non si possono più giocare e non danno punti. Chi le aveva giocate
-- deve giocare le nuove.
-- Lo script si ferma senza toccare niente se una delle sei ha già un risultato
-- (cioè se è già cominciata).
-- ============================================================

do $$
begin
  if exists (
    select 1 from public.risultati r join public.schedine s on s.id = r.schedina_id
    where s.nome in ('Serie A · 15ª giornata', 'Serie B · 17ª giornata', 'Serie C · 18ª giornata',
               'Serie A · 16ª giornata', 'Serie B · 18ª giornata', 'Serie C · 19ª giornata')
  ) then
    raise exception 'Una delle schedine da sostituire ha già un risultato: non tocco niente.';
  end if;
end $$;

-- 1) Le sei schedine per serie passano in archivio.
update public.schedine set attiva = false
where attiva is distinct from false
  and nome in ('Serie A · 15ª giornata', 'Serie B · 17ª giornata', 'Serie C · 18ª giornata',
               'Serie A · 16ª giornata', 'Serie B · 18ª giornata', 'Serie C · 19ª giornata');

-- 2) Le quattro giornate miste.

insert into public.schedine (nome, torneo, fase, attiva, deadline, partite)
select 'Giornata del 12 dicembre', 'Campionati italiani 2026/27', 'campionato', true,
  '2026-12-12 13:30:00+00',
  '[
    {"home":"Cagliari","away":"Venezia","date":"2026-12-12","ora":"15:00","competizione":"Serie A"},
    {"home":"Lecce","away":"Sassuolo","date":"2026-12-12","ora":"18:00","competizione":"Serie A"},
    {"home":"Como","away":"Bologna","date":"2026-12-12","ora":"20:45","competizione":"Serie A"},
    {"home":"Juve Stabia","away":"Padova","date":"2026-12-12","ora":"15:00","competizione":"Serie B"},
    {"home":"Mantova","away":"Benevento","date":"2026-12-12","ora":"15:00","competizione":"Serie B"},
    {"home":"Pisa","away":"Ascoli","date":"2026-12-12","ora":"15:00","competizione":"Serie B"},
    {"home":"Cesena","away":"Palermo","date":"2026-12-12","ora":"17:15","competizione":"Serie B"},
    {"home":"Sampdoria","away":"L.R. Vicenza","date":"2026-12-12","ora":"19:30","competizione":"Serie B"},
    {"home":"Lumezzane","away":"Treviso","date":"2026-12-12","ora":"14:30","competizione":"Serie C"},
    {"home":"AlbinoLeffe","away":"Lecco","date":"2026-12-12","ora":"17:30","competizione":"Serie C"}
  ]'::jsonb
where not exists (select 1 from public.schedine where nome = 'Giornata del 12 dicembre');

insert into public.schedine (nome, torneo, fase, attiva, deadline, partite)
select 'Giornata del 13 dicembre', 'Campionati italiani 2026/27', 'campionato', true,
  '2026-12-13 11:30:00+00',
  '[
    {"home":"Lazio","away":"Roma","date":"2026-12-13","ora":"12:30","competizione":"Serie A"},
    {"home":"Inter","away":"Torino","date":"2026-12-13","ora":"15:00","competizione":"Serie A"},
    {"home":"Parma","away":"Fiorentina","date":"2026-12-13","ora":"18:00","competizione":"Serie A"},
    {"home":"Napoli","away":"Milan","date":"2026-12-13","ora":"20:45","competizione":"Serie A"},
    {"home":"Cremonese","away":"Carrarese","date":"2026-12-13","ora":"15:00","competizione":"Serie B"},
    {"home":"Südtirol","away":"Hellas Verona","date":"2026-12-13","ora":"15:00","competizione":"Serie B"},
    {"home":"Virtus Entella","away":"Arezzo","date":"2026-12-13","ora":"15:00","competizione":"Serie B"},
    {"home":"Avellino","away":"Empoli","date":"2026-12-13","ora":"17:15","competizione":"Serie B"},
    {"home":"Modena","away":"Catanzaro","date":"2026-12-13","ora":"19:30","competizione":"Serie B"},
    {"home":"Juventus Next Gen","away":"Folgore Caratese","date":"2026-12-13","ora":"12:30","competizione":"Serie C"}
  ]'::jsonb
where not exists (select 1 from public.schedine where nome = 'Giornata del 13 dicembre');

insert into public.schedine (nome, torneo, fase, attiva, deadline, partite)
select 'Giornata del 19 dicembre', 'Campionati italiani 2026/27', 'campionato', true,
  '2026-12-19 13:30:00+00',
  '[
    {"home":"Sassuolo","away":"Parma","date":"2026-12-19","ora":"15:00","competizione":"Serie A"},
    {"home":"Milan","away":"Como","date":"2026-12-19","ora":"18:00","competizione":"Serie A"},
    {"home":"Roma","away":"Juventus","date":"2026-12-19","ora":"20:45","competizione":"Serie A"},
    {"home":"Alcione Milano","away":"Juventus Next Gen","date":"2026-12-19","ora":"14:30","competizione":"Serie C"},
    {"home":"Trento","away":"Novara","date":"2026-12-19","ora":"14:30","competizione":"Serie C"},
    {"home":"Pianese","away":"Spezia","date":"2026-12-19","ora":"14:30","competizione":"Serie C"},
    {"home":"Torres","away":"Vis Pesaro","date":"2026-12-19","ora":"14:30","competizione":"Serie C"},
    {"home":"Campobasso","away":"Reggiana","date":"2026-12-19","ora":"17:30","competizione":"Serie C"},
    {"home":"Livorno","away":"Gubbio","date":"2026-12-19","ora":"17:30","competizione":"Serie C"},
    {"home":"Pescara","away":"Latina","date":"2026-12-19","ora":"17:30","competizione":"Serie C"}
  ]'::jsonb
where not exists (select 1 from public.schedine where nome = 'Giornata del 19 dicembre');

insert into public.schedine (nome, torneo, fase, attiva, deadline, partite)
select 'Giornata del 20 dicembre', 'Campionati italiani 2026/27', 'campionato', true,
  '2026-12-20 11:30:00+00',
  '[
    {"home":"Dolomiti Bellunesi","away":"Pergolettese","date":"2026-12-20","ora":"12:30","competizione":"Serie C"},
    {"home":"Inter U23","away":"Casarano","date":"2026-12-20","ora":"12:30","competizione":"Serie C"},
    {"home":"Fiorentina","away":"Bologna","date":"2026-12-20","ora":"12:30","competizione":"Serie A"},
    {"home":"Torino","away":"Cagliari","date":"2026-12-20","ora":"15:00","competizione":"Serie A"},
    {"home":"Venezia","away":"Monza","date":"2026-12-20","ora":"15:00","competizione":"Serie A"},
    {"home":"Atalanta","away":"Napoli","date":"2026-12-20","ora":"20:45","competizione":"Serie A"},
    {"home":"Pro Vercelli","away":"AlbinoLeffe","date":"2026-12-20","ora":"14:30","competizione":"Serie C"},
    {"home":"Union Brescia","away":"Lumezzane","date":"2026-12-20","ora":"14:30","competizione":"Serie C"},
    {"home":"Perugia","away":"Atalanta U23","date":"2026-12-20","ora":"14:30","competizione":"Serie C"},
    {"home":"Catania","away":"Foggia","date":"2026-12-20","ora":"14:30","competizione":"Serie C"}
  ]'::jsonb
where not exists (select 1 from public.schedine where nome = 'Giornata del 20 dicembre');

-- Riepilogo: le schedine di dicembre dopo la sostituzione (attiva = false: in archivio).
select s.id, s.nome, s.deadline, s.attiva, jsonb_array_length(s.partite) as partite,
  (select count(*) from public.pronostici pr where pr.schedina_id = s.id) as pronostici
from public.schedine s
where s.deadline >= '2026-12-10' and s.deadline < '2026-12-27'
order by s.deadline;
