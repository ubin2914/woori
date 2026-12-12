-- Send a test push to one account (run in the Supabase SQL editor). Change the e-mail.
select net.http_post(
  url := 'https://swegyhiwleengwgaawwz.supabase.co/functions/v1/notify',
  headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret')),
  body := jsonb_build_object('type', 'test', 'user_id', (select id from auth.users where email = 'me@example.com'))
);
