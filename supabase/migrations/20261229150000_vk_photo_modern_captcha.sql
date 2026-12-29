-- VK Photo Saver: support modern VK ID CAPTCHA challenges.
-- The old captcha_sid/captcha_img path remains available for compatibility.
alter table private.vk_photo_jobs
  add column if not exists captcha_redirect_uri text,
  add column if not exists captcha_remixstlid text;

alter table private.vk_photo_job_items
  add column if not exists captcha_success_token text,
  add column if not exists captcha_remixstlid text;

create or replace function public.vk_photo_job_require_captcha_v2(
  p_item_id bigint,
  p_captcha_sid text,
  p_captcha_img text,
  p_redirect_uri text,
  p_remixstlid text,
  p_error text
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_job_id uuid;
  v_redirect text := nullif(trim(coalesce(p_redirect_uri,'')),'');
begin
  if nullif(trim(coalesce(p_captcha_sid,'')),'') is null and v_redirect is null then
    raise exception 'VK CAPTCHA challenge data is missing';
  end if;
  if v_redirect is not null and (
    length(v_redirect)>8000 or
    v_redirect !~ '^https://id\\.vk\\.(ru|com)/not_robot_captcha([?]|$)'
  ) then
    raise exception 'VK CAPTCHA redirect URI is invalid';
  end if;
  if length(coalesce(p_remixstlid,''))>128 then
    raise exception 'VK CAPTCHA remixstlid is invalid';
  end if;

  update private.vk_photo_job_items
     set status='pending',
         captcha_sid=nullif(left(coalesce(p_captcha_sid,''),500),''),
         captcha_key=null,
         captcha_success_token=null,
         captcha_remixstlid=nullif(left(coalesce(p_remixstlid,''),128),''),
         error_message=left(coalesce(p_error,'VK CAPTCHA required'),500)
   where id=p_item_id and status='processing'
   returning job_id into v_job_id;
  if v_job_id is null then
    raise exception 'CAPTCHA item is no longer processing';
  end if;

  update private.vk_photo_jobs
     set status='captcha_required',
         captcha_sid=nullif(left(coalesce(p_captcha_sid,''),500),''),
         captcha_img=left(coalesce(p_captcha_img,''),4000),
         captcha_redirect_uri=left(coalesce(v_redirect,''),8000),
         captcha_remixstlid=nullif(left(coalesce(p_remixstlid,''),128),''),
         captcha_item_id=p_item_id,
         error_message='VK запросил проверку. Очередь приостановлена.',
         worker_lock_until=null,
         updated_at=now()
   where id=v_job_id and status='running';
  if not found then
    raise exception 'Copy job is not in running state';
  end if;
end;
$function$;

create or replace function public.vk_photo_job_captcha_submit_v2(
  p_job_id uuid,
  p_job_key text,
  p_success_token text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_item_id bigint;
  v_remixstlid text;
begin
  if coalesce(trim(p_success_token),'')='' or length(p_success_token)>4096 then
    raise exception 'VK CAPTCHA success token is empty or invalid';
  end if;

  select captcha_item_id,captcha_remixstlid
    into v_item_id,v_remixstlid
    from private.vk_photo_jobs
   where id=p_job_id
     and job_key_hash=encode(extensions.digest(convert_to(p_job_key,'UTF8'),'sha256'),'hex')
     and status='captcha_required'
   for update;
  if v_item_id is null then
    raise exception 'VK CAPTCHA is not pending for this job';
  end if;

  update private.vk_photo_job_items
     set status='pending',
         captcha_sid=null,
         captcha_key=null,
         captcha_success_token=trim(p_success_token),
         captcha_remixstlid=nullif(left(coalesce(v_remixstlid,''),128),''),
         next_attempt_at=now(),
         error_message=null
   where id=v_item_id and job_id=p_job_id and status='pending';
  if not found then
    raise exception 'VK CAPTCHA item was not found';
  end if;

  update private.vk_photo_jobs
     set status='queued',
         captcha_sid=null,
         captcha_img=null,
         captcha_redirect_uri=null,
         captcha_remixstlid=null,
         captcha_item_id=null,
         error_message=null,
         worker_lock_until=null,
         updated_at=now()
   where id=p_job_id;
  return jsonb_build_object('ok',true);
end;
$function$;

create or replace function public.vk_photo_claim_captcha_token(p_item_id bigint)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_token text;
  v_remixstlid text;
begin
  select captcha_success_token,captcha_remixstlid
    into v_token,v_remixstlid
    from private.vk_photo_job_items
   where id=p_item_id and status='processing'
   for update;
  if not found then return null; end if;

  update private.vk_photo_job_items
     set captcha_success_token=null,
         captcha_remixstlid=null
   where id=p_item_id;

  if v_token is null then return null; end if;
  return jsonb_build_object('success_token',v_token,'remixstlid',v_remixstlid);
end;
$function$;

create or replace function public.vk_photo_job_status(p_job_id uuid,p_job_key text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_job private.vk_photo_jobs%rowtype;
begin
  select * into v_job
    from private.vk_photo_jobs
   where id=p_job_id
     and job_key_hash=encode(extensions.digest(convert_to(p_job_key,'UTF8'),'sha256'),'hex');
  if not found then raise exception 'Job not found'; end if;
  return jsonb_build_object(
    'job_id',v_job.id,
    'status',v_job.status,
    'total',v_job.total,
    'processed',v_job.processed,
    'copied',v_job.copied,
    'failed',v_job.failed,
    'parallel',1,
    'error',v_job.error_message,
    'captcha_sid',v_job.captcha_sid,
    'captcha_img',v_job.captcha_img,
    'captcha_redirect_uri',v_job.captcha_redirect_uri,
    'captcha_remixstlid',v_job.captcha_remixstlid,
    'updated_at',v_job.updated_at
  );
end;
$function$;

revoke all on function public.vk_photo_job_require_captcha_v2(bigint,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.vk_photo_job_require_captcha_v2(bigint,text,text,text,text,text) to service_role;
revoke all on function public.vk_photo_job_captcha_submit_v2(uuid,text,text) from public, anon, authenticated;
grant execute on function public.vk_photo_job_captcha_submit_v2(uuid,text,text) to service_role;
revoke all on function public.vk_photo_claim_captcha_token(bigint) from public, anon, authenticated;
grant execute on function public.vk_photo_claim_captcha_token(bigint) to service_role;
