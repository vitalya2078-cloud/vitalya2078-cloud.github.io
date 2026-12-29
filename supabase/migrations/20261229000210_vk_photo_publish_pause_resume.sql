alter table private.vk_photo_publish_jobs drop constraint if exists vk_photo_publish_jobs_status_check;
alter table private.vk_photo_publish_jobs add constraint vk_photo_publish_jobs_status_check
  check (status in ('queued','running','paused','cancelled','completed','completed_with_errors','failed'));

create or replace function public.vk_photo_publish_pause(p_job_id uuid,p_job_key text)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
  update private.vk_photo_publish_jobs set status='paused',worker_lock_until=null,updated_at=now()
  where id=p_job_id and job_key_hash=encode(extensions.digest(convert_to(p_job_key,'UTF8'),'sha256'),'hex') and status in ('queued','running');
  if not found then
    if exists(select 1 from private.vk_photo_publish_jobs where id=p_job_id and job_key_hash=encode(extensions.digest(convert_to(p_job_key,'UTF8'),'sha256'),'hex') and status='paused') then return true; end if;
    raise exception 'Publication task not found or cannot be paused';
  end if;
  return true;
end $$;

create or replace function public.vk_photo_publish_resume(p_job_id uuid,p_job_key text)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
  update private.vk_photo_publish_jobs set status='queued',next_publish_at=now(),worker_lock_until=null,updated_at=now()
  where id=p_job_id and job_key_hash=encode(extensions.digest(convert_to(p_job_key,'UTF8'),'sha256'),'hex') and status='paused';
  if not found then raise exception 'Publication task is not paused or key is invalid'; end if;
  return true;
end $$;

create or replace function public.vk_photo_publish_create(
  p_token text,p_vk_user_id bigint,p_group_id bigint,p_photos jsonb,p_photos_per_post integer,p_interval_seconds integer,p_message text,p_repeat_mode text default 'none'
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_id uuid:=gen_random_uuid(); v_key text:=gen_random_uuid()::text||gen_random_uuid()::text; v_secret uuid; v_total integer;
begin
  if p_token is null or length(p_token)<10 or length(p_token)>4096 then raise exception 'Invalid VK token'; end if;
  if p_vk_user_id<=0 or p_group_id<=0 then raise exception 'Invalid user or community ID'; end if;
  if p_photos_per_post not between 1 and 10 then raise exception 'Photos per post must be 1..10'; end if;
  if p_interval_seconds<300 or p_interval_seconds>2592000 then raise exception 'Publication interval must be between 5 minutes and 30 days'; end if;
  if p_repeat_mode not in ('none','rare') then raise exception 'Invalid repeat mode'; end if;
  if jsonb_typeof(p_photos)<>'array' then raise exception 'Photo list must be an array'; end if;
  select jsonb_array_length(p_photos) into v_total;
  if v_total<1 or v_total>20000 then raise exception 'Photo list size must be 1..20000'; end if;
  if exists(select 1 from private.vk_photo_publish_jobs where vk_user_id=p_vk_user_id and status in ('queued','running','paused')) then raise exception 'A publication task is already active for this VK account'; end if;
  if exists(select 1 from jsonb_array_elements(p_photos) x where coalesce(x->>'owner_id','') !~ '^-?[0-9]+$' or coalesce(x->>'id','') !~ '^[0-9]+$' or (x->>'id')::bigint<=0) then raise exception 'Photo list contains invalid IDs'; end if;
  v_secret:=vault.create_secret(p_token,'vk-publish-'||v_id::text,'Temporary VK user token for scheduled photo publishing; deleted when task ends');
  insert into private.vk_photo_publish_jobs(id,vk_user_id,target_group_id,token_secret_id,job_key_hash,total,photos_per_post,interval_seconds,message_text,repeat_mode)
  values(v_id,p_vk_user_id,p_group_id,v_secret,encode(extensions.digest(convert_to(v_key,'UTF8'),'sha256'),'hex'),v_total,p_photos_per_post,p_interval_seconds,left(coalesce(p_message,''),5000),p_repeat_mode);
  insert into private.vk_photo_publish_items(job_id,seq,source_owner_id,source_photo_id,access_key,is_repeat)
  select v_id,x.ordinality::integer,(x.value->>'owner_id')::bigint,(x.value->>'id')::bigint,nullif(x.value->>'access_key',''),coalesce((x.value->>'is_repeat')::boolean,false)
  from jsonb_array_elements(p_photos) with ordinality as x(value,ordinality);
  return jsonb_build_object('job_id',v_id,'job_key',v_key,'status','queued','total',v_total);
end $$;

create or replace function public.vk_photo_publish_cancel(p_job_id uuid,p_job_key text)
returns boolean language plpgsql security definer set search_path=''
as $$
declare j private.vk_photo_publish_jobs%rowtype;
begin
  select * into j from private.vk_photo_publish_jobs where id=p_job_id and job_key_hash=encode(extensions.digest(convert_to(p_job_key,'UTF8'),'sha256'),'hex') for update;
  if not found then raise exception 'Publication task not found'; end if;
  if j.status in ('queued','running','paused') then
    update private.vk_photo_publish_jobs set status='cancelled',worker_lock_until=null,post_guid=null,updated_at=now() where id=p_job_id;
    update private.vk_photo_publish_items set status='pending',updated_at=now() where job_id=p_job_id and status='processing';
    delete from vault.secrets where id=j.token_secret_id;
  end if;
  return true;
end $$;

revoke all on function public.vk_photo_publish_pause(uuid,text) from public,anon,authenticated;
revoke all on function public.vk_photo_publish_resume(uuid,text) from public,anon,authenticated;
grant execute on function public.vk_photo_publish_pause(uuid,text) to service_role;
grant execute on function public.vk_photo_publish_resume(uuid,text) to service_role;
