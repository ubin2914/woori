-- 직접 만든 앨범: 사진 한 장마다 댓글 (인스타 스토리 댓글처럼). 알림 없음. (사용자 2026-12-14, execute_sql로 적용됨)
create table if not exists public.album_comments (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.album_photos(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 200),
  created_at timestamptz not null default now()
);
create index if not exists album_comments_photo on public.album_comments (photo_id, created_at);
alter table public.album_comments enable row level security;
create policy acomments_read on public.album_comments for select to authenticated using (couple_id = public.my_couple());
create policy acomments_insert on public.album_comments for insert to authenticated
  with check (couple_id = public.my_couple() and author_id = (select auth.uid())
              and exists (select 1 from public.album_photos p where p.id = photo_id and p.couple_id = public.my_couple()));
create policy acomments_delete on public.album_comments for delete to authenticated using (couple_id = public.my_couple() and author_id = (select auth.uid()));
revoke all on public.album_comments from anon, authenticated;
grant select, insert, delete on public.album_comments to authenticated;
grant select, insert, update, delete on public.album_comments to service_role;
alter table public.album_comments replica identity full;
alter publication supabase_realtime add table public.album_comments;
