import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL, DEMO } from '../config';

// An invite or password-reset email lands here with #...&type=invite|recovery; remember it before the client consumes the hash.
export const AUTH_LINK_TYPE = typeof location !== 'undefined' ? new URLSearchParams(location.hash.slice(1)).get('type') : null;

export const sb = DEMO ? (null as never) : createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

const MESSAGES: Record<string, string> = {
  not_owner: '기록한 사람만 고칠 수 있어요', no_photo: '사진을 골라 주세요', image: '사진을 읽지 못했어요',
  already_requested: '이미 이 날짜에 요청이 있어요',
  past_date: '지난 날짜에는 요청할 수 없어요',
  not_past: '오늘부터는 기록 대신 요청해 주세요',
  unavailable: '못 만나는 날이라 요청할 수 없어요',
  stale: '상대가 먼저 바꿨어요. 최신 상태로 다시 불러왔어요',
  not_member: '연결된 커플 계정이 아니에요',
};
export function errText(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? '';
  const code = (e as { code?: string })?.code ?? '';
  if (code === 'over_email_send_rate_limit' || /rate limit/i.test(msg)) return '메일을 너무 자주 보냈어요. 1시간쯤 뒤에 한 번만 다시 눌러 주세요';
  if (code === 'invalid_credentials' || /Invalid login/i.test(msg)) return '이메일이나 비밀번호가 맞지 않아요';
  for (const k in MESSAGES) if (msg.includes(k)) return MESSAGES[k];
  if (!navigator.onLine || /fetch|network/i.test(msg)) return '인터넷 연결을 확인해 주세요. 저장하지 못했어요';
  return '저장하지 못했어요. 다시 시도해 주세요';
}
