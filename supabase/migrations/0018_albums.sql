-- 직접 만드는 앨범 (사용자 2026-12-14): 인생네컷 같은 사진 모음. 비율은 올린 그대로, 알림 없음.
-- 사진 파일은 비공개 버킷 shots/{couple_id}/albums/{album_id}/{user_id}-{n}.jpg (0016 정책 그대로 적용)
create table if not exists public.albums (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.album_photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albums(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  path text not null check (char_length(path) <= 300),
  w int not null default 3 check (w > 0), h int not null default 4 check (h > 0),
  created_at timestamptz not null default now()
);
create index if not exists album_photos_album on public.album_photos (album_id, created_at);
alter table public.albums enable row level security;
alter table public.album_photos enable row level security;

-- 둘 다 보고 만들 수 있음. 이름 바꾸기·앨범 지우기는 만든 사람만. 사진은 둘 다 올리고, 지우기는 올린 사람만
create policy albums_read on public.albums for select to authenticated using (couple_id = public.my_couple());
create policy albums_insert on public.albums for insert to authenticated with check (couple_id = public.my_couple() and created_by = (select auth.uid()));
create policy albums_update on public.albums for update to authenticated using (couple_id = public.my_couple() and created_by = (select auth.uid())) with check (couple_id = public.my_couple() and created_by = (select auth.uid()));
create policy albums_delete on public.albums for delete to authenticated using (couple_id = public.my_couple() and created_by = (select auth.uid()));
create policy aphotos_read on public.album_photos for select to authenticated using (couple_id = public.my_couple());
create policy aphotos_insert on public.album_photos for insert to authenticated
  with check (couple_id = public.my_couple() and author_id = (select auth.uid())
              and exists (select 1 from public.albums a where a.id = album_id and a.couple_id = public.my_couple())
              and split_part(path, '/', 1) = couple_id::text and split_part(path, '/', 2) = 'albums'
              and split_part(path, '/', 4) like (select auth.uid())::text || '-%');
create policy aphotos_delete on public.album_photos for delete to authenticated using (couple_id = public.my_couple() and author_id = (select auth.uid()));

revoke all on public.albums, public.album_photos from anon, authenticated;
grant select, insert, delete on public.albums to authenticated;
grant update (name) on public.albums to authenticated;
grant select, insert, delete on public.album_photos to authenticated;
grant select, insert, update, delete on public.albums, public.album_photos to service_role;
alter table public.albums replica identity full;
alter table public.album_photos replica identity full;
alter publication supabase_realtime add table public.albums;
alter publication supabase_realtime add table public.album_photos;
-- 알림 트리거 없음 (사용자: 직접 만든 앨범은 알림을 보내지 않음)
