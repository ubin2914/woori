-- 알림은 데이트 요청·수락·거절과 기념일만 (사용자 2026-12-12). 일정·위시리스트·데이트 기록은 알림 없음
drop trigger if exists push_ev_ins on public.events;
drop trigger if exists push_wish_ins on public.wishes;
