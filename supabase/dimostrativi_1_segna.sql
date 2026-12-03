-- ============================================================
-- 90 & Goal — Account dimostrativi · PASSO 1: segnarli
-- Esegui nel SQL Editor di Supabase. Idempotente: si può rilanciare.
--
-- Gli account finti inseriti a mano durante i Mondiali vengono contrassegnati
-- (profiles.dimostrativo = true). Continuano a comparire in classifica come gli altri,
-- ma il pannello admin li tiene fuori da iscritti, pronostici, tendenze e crescita.
--
-- Come li riconosce: hanno giocato almeno una schedina dei Mondiali e NON hanno mai
-- fatto un accesso (auth.users.last_sign_in_at vuoto). Una persona vera, per giocare,
-- deve essere entrata almeno una volta. Gli admin non vengono mai segnati.
--
-- ⚠️ Alla fine lo script mostra l'elenco: CONTROLLALO prima del passo 2.
--    Per togliere il segno a uno:   update public.profiles set dimostrativo = false where username = '...';
--    Per aggiungerne uno a mano:    update public.profiles set dimostrativo = true  where username = '...';
-- ============================================================

alter table public.profiles add column if not exists dimostrativo boolean not null default false;

update public.profiles p
set dimostrativo = true
from auth.users u
where u.id = p.id
  and u.last_sign_in_at is null
  and coalesce(p.is_admin, false) = false
  and p.dimostrativo = false
  and exists (
    select 1 from public.pronostici pr
      join public.schedine s on s.id = pr.schedina_id
    where pr.user_id = p.id and s.torneo = 'Mondiali 2026'
  );

-- Elenco da controllare: chi è segnato, quando è stato creato, quante schedine ha giocato.
select p.username, p.full_name, p.created_at::date as creato,
  (select count(*) from public.pronostici pr where pr.user_id = p.id) as schedine_giocate,
  (select count(*) from public.profiles where dimostrativo) as totale_dimostrativi,
  (select count(*) from public.profiles where not dimostrativo and not coalesce(is_admin, false)) as totale_veri
from public.profiles p
where p.dimostrativo
order by p.username;
