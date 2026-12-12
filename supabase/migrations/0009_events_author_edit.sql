-- 일정은 쓴 사람만 고친다. 상대는 함께 보기 일정을 볼 수만 있다 (사용자 2026-12-12)
drop policy if exists events_update on public.events;
create policy events_update on public.events for update to authenticated
  using (couple_id = public.my_couple() and author_id = auth.uid())
  with check (couple_id = public.my_couple() and author_id = auth.uid());
