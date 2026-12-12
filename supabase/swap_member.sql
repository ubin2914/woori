-- 테스트 계정을 실제 상대 계정으로 교체 (앱 완성 후)
-- 1) Authentication → Users에서 상대 이메일로 초대 (새 계정 생성)
-- 2) 아래 이메일 두 개를 바꿔 실행. 역할(A/B)·색·일정 소유권은 그대로 넘어감
--    테스트 데이터를 지우려면 별도로 정리. 교체 전에 모든 user_id 참조 테이블을 다시 점검할 것
begin;
with old as (select id from auth.users where email = 'ubin2914@gmail.com'),
     new as (select id from auth.users where email = 'partner@example.com')
update public.members set user_id = (select id from new) where user_id = (select id from old);
update public.events set author_id = (select id from auth.users where email = 'partner@example.com')
  where author_id = (select id from auth.users where email = 'ubin2914@gmail.com');
insert into public.notification_prefs (user_id) select user_id from public.members on conflict do nothing;
commit;
