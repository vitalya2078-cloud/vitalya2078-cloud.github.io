-- VK Photo Saver: refresh an expired VK CAPTCHA session without losing copy progress.
create or replace function public.vk_photo_job_captcha_refresh(
  p_job_id uuid,
  p_job_key text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_item_id bigint;
begin
  select captcha_item_id
    into v_item_id
    from private.vk_photo_jobs
   where id = p_job_id
     and job_key_hash = encode(extensions.digest(convert_to(p_job_key, 'UTF8'), 'sha256'), 'hex')
     and status = 'captcha_required'
   for update;

  if v_item_id is null then
    raise exception 'VK CAPTCHA is not pending for this job';
  end if;

  update private.vk_photo_job_items
     set status = 'pending',
         captcha_sid = null,
         captcha_key = null,
         captcha_success_token = null,
         captcha_remixstlid = null,
         next_attempt_at = now(),
         error_message = null
   where id = v_item_id
     and job_id = p_job_id
     and status = 'pending';

  if not found then
    raise exception 'VK CAPTCHA item is no longer pending';
  end if;

  update private.vk_photo_jobs
     set status = 'queued',
         captcha_sid = null,
         captcha_img = null,
         captcha_redirect_uri = null,
         captcha_remixstlid = null,
         captcha_item_id = null,
         error_message = null,
         worker_lock_until = null,
         updated_at = now()
   where id = p_job_id
     and status = 'captcha_required';

  if not found then
    raise exception 'Copy job is no longer waiting for CAPTCHA';
  end if;

  return jsonb_build_object('ok', true, 'status', 'queued', 'captcha_refreshed', true);
end;
$function$;

revoke all on function public.vk_photo_job_captcha_refresh(uuid, text) from public, anon, authenticated;
grant execute on function public.vk_photo_job_captcha_refresh(uuid, text) to service_role;
