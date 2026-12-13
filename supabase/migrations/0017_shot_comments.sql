-- 우리의 한장 댓글은 데이트 기록 한마디와 따로 (사용자 2026-12-14). 같은 테이블, kind로 나눔.
alter table public.date_words add column if not exists kind text not null default 'date';
alter table public.date_words drop constraint if exists date_words_kind_check;
alter table public.date_words add constraint date_words_kind_check check (kind in ('date', 'shot'));

drop function if exists public.add_word(uuid, text);
create or replace function public.add_word(p_id uuid, p_text text, p_kind text default 'date') returns public.date_words
language plpgsql security definer set search_path = public as $$
declare x public.date_requests; w public.date_words; d date; s text := left(trim(coalesce(p_text, '')), 200);
begin
  if s = '' then raise exception 'empty'; end if;
  if p_kind not in ('date', 'shot') then raise exception 'stale'; end if;
  select * into x from date_requests where id = p_id and couple_id = public.my_couple() and status = 'confirmed';
  if x.id is null then raise exception 'stale'; end if;
  if p_kind = 'shot' then
    -- photo comments belong to one day
    insert into date_words (couple_id, ref, date, author_id, text, kind) values (x.couple_id, x.id, x.date, auth.uid(), s, 'shot') returning * into w;
  else
    select min(date) into d from date_requests where couple_id = x.couple_id and status = 'confirmed' and (id = p_id or (x.batch is not null and batch = x.batch));
    insert into date_words (couple_id, ref, date, author_id, text, kind) values (x.couple_id, coalesce(x.batch, x.id), d, auth.uid(), s, 'date') returning * into w;
  end if;
  return w;
end $$;
revoke execute on function public.add_word(uuid, text, text) from anon, public;
grant execute on function public.add_word(uuid, text, text) to authenticated;
