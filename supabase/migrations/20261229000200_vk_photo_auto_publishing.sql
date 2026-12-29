-- VK Photo Saver: durable scheduled publishing queue.
create table if not exists private.vk_photo_publish_jobs (
  id uuid primary key default gen_random_uuid(),
  vk_user_id bigint not null,
  target_group_id bigint not null,
  token_secret_id uuid,
  job_key_hash text not null,
  status text not null default 'queued' check (status in ('queued','running','cancelled','completed','completed_with_errors','failed')),
  total integer not null default 0,
  processed integer not null default 0,
  published_photos integer not null default 0,
  failed_photos integer not null default 0,
  published_posts integer not null default 0,
  photos_per_post smallint not null,
  interval_seconds integer not null,
  message_text text not null default '',
  repeat_mode text not null default 'none' check (repeat_mode in ('none','rare')),
  next_publish_at timestamptz not null default now(),
  worker_lock_until timestamptz,
  post_guid uuid,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists vk_photo_publish_jobs_due_idx on private.vk_photo_publish_jobs(status,next_publish_at,created_at);
create table if not exists private.vk_photo_publish_items (
  id bigint generated always as identity primary key,
  job_id uuid not null references private.vk_photo_publish_jobs(id) on delete cascade,
  seq integer not null,
  source_owner_id bigint not null,
  source_photo_id bigint not null,
  access_key text,
  is_repeat boolean not null default false,
  status text not null default 'pending' check (status in ('pending','processing','published','failed')),
  attempts smallint not null default 0,
  post_id bigint,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(job_id,seq)
);
create index if not exists vk_photo_publish_items_queue_idx on private.vk_photo_publish_items(job_id,status,seq);

create or replace function public.vk_photo_publish_create(
  p_token text,p_vk_user_id bigint,p_group_id bigint,p_photos jsonb,
  p_photos_per_post integer,p_interval_seconds integer,p_message text,p_repeat_mode text default 'none'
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
  if exists(select 1 from private.vk_photo_publish_jobs where vk_user_id=p_vk_user_id and status in ('queued','running')) then raise exception 'A publication task is already active for this VK account'; end if;
  if exists(select 1 from jsonb_array_elements(p_photos) x where coalesce(x->>'owner_id','') !~ '^-?[0-9]+$' or coalesce(x->>'id','') !~ '^[0-9]+$' or (x->>'id')::bigint<=0) then raise exception 'Photo list contains invalid IDs'; end if;
  v_secret:=vault.create_secret(p_token,'vk-publish-'||v_id::text,'Temporary VK user token for scheduled photo publishing; deleted when task ends');
  insert into private.vk_photo_publish_jobs(id,vk_user_id,target_group_id,token_secret_id,job_key_hash,total,photos_per_post,interval_seconds,message_text,repeat_mode)
  values(v_id,p_vk_user_id,p_group_id,v_secret,encode(extensions.digest(convert_to(v_key,'UTF8'),'sha256'),'hex'),v_total,p_photos_per_post,p_interval_seconds,left(coalesce(p_message,''),5000),p_repeat_mode);
  insert into private.vk_photo_publish_items(job_id,seq,source_owner_id,source_photo_id,access_key,is_repeat)
  select v_id,x.ordinality::integer,(x.value->>'owner_id')::bigint,(x.value->>'id')::bigint,nullif(x.value->>'access_key',''),coalesce((x.value->>'is_repeat')::boolean,false)
  from jsonb_array_elements(p_photos) with ordinality as x(value,ordinality);
  return jsonb_build_object('job_id',v_id,'job_key',v_key,'status','queued','total',v_total);
end $$;

create or replace function public.vk_photo_publish_claim()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare j private.vk_photo_publish_jobs%rowtype; v_token text; v_items jsonb;
begin
  select * into j from private.vk_photo_publish_jobs
  where status in ('queued','running') and next_publish_at<=now() and coalesce(worker_lock_until,'-infinity'::timestamptz)<now()
  order by next_publish_at,created_at for update skip locked limit 1;
  if not found then return null; end if;
  update private.vk_photo_publish_items set status='pending',updated_at=now() where job_id=j.id and status='processing';
  select coalesce(jsonb_agg(jsonb_build_object('item_id',q.id,'owner_id',q.source_owner_id,'photo_id',q.source_photo_id,'access_key',q.access_key,'is_repeat',q.is_repeat,'attempts',q.attempts) order by q.seq),'[]'::jsonb)
  into v_items from (select * from private.vk_photo_publish_items where job_id=j.id and status='pending' order by seq limit j.photos_per_post for update) q;
  if jsonb_array_length(v_items)=0 then
    update private.vk_photo_publish_jobs set status=case when failed_photos>0 then 'completed_with_errors' else 'completed' end,worker_lock_until=null,updated_at=now() where id=j.id;
    delete from vault.secrets where id=j.token_secret_id; return null;
  end if;
  update private.vk_photo_publish_items set status='processing',updated_at=now() where id in (select (x->>'item_id')::bigint from jsonb_array_elements(v_items) x);
  update private.vk_photo_publish_jobs set status='running',worker_lock_until=now()+interval '180 seconds',post_guid=coalesce(post_guid,gen_random_uuid()),updated_at=now() where id=j.id;
  select decrypted_secret into v_token from vault.decrypted_secrets where id=j.token_secret_id;
  return jsonb_build_object('job_id',j.id,'group_id',j.target_group_id,'token',v_token,'message',j.message_text,
    'post_guid',(select post_guid from private.vk_photo_publish_jobs where id=j.id),'interval_seconds',j.interval_seconds,
    'item_ids',(select jsonb_agg((x->>'item_id')::bigint) from jsonb_array_elements(v_items) x),'photos',v_items,'vk_user_id',j.vk_user_id);
end $$;

create or replace function public.vk_photo_publish_finish(p_job_id uuid,p_item_ids bigint[],p_success boolean,p_post_id bigint default null,p_error text default null,p_retry boolean default false)
returns boolean language plpgsql security definer set search_path=''
as $$
declare j private.vk_photo_publish_jobs%rowtype; v_count integer; v_pending integer; v_failed integer;
begin
  select * into j from private.vk_photo_publish_jobs where id=p_job_id for update;
  if not found then return false; end if;
  if j.status='cancelled' then return true; end if;
  if p_success then
    update private.vk_photo_publish_items set status='published',post_id=p_post_id,error_message=null,updated_at=now() where job_id=p_job_id and id=any(p_item_ids) and status='processing';
    get diagnostics v_count=row_count;
    update private.vk_photo_publish_jobs set published_photos=published_photos+v_count,published_posts=published_posts+1,processed=processed+v_count,
      post_guid=null,worker_lock_until=null,next_publish_at=now()+make_interval(secs=>interval_seconds),error_message=null,updated_at=now() where id=p_job_id;
  elsif p_retry then
    update private.vk_photo_publish_items set status='pending',attempts=attempts+1,error_message=left(p_error,1000),updated_at=now() where job_id=p_job_id and id=any(p_item_ids) and status='processing';
    update private.vk_photo_publish_jobs set worker_lock_until=null,next_publish_at=now()+interval '60 seconds',error_message=left(p_error,1000),updated_at=now() where id=p_job_id;
  else
    update private.vk_photo_publish_items set status='failed',attempts=attempts+1,error_message=left(p_error,1000),updated_at=now() where job_id=p_job_id and id=any(p_item_ids) and status='processing';
    get diagnostics v_count=row_count;
    update private.vk_photo_publish_jobs set failed_photos=failed_photos+v_count,processed=processed+v_count,post_guid=null,worker_lock_until=null,
      next_publish_at=now()+make_interval(secs=>interval_seconds),error_message=left(p_error,1000),updated_at=now() where id=p_job_id;
  end if;
  select count(*) into v_pending from private.vk_photo_publish_items where job_id=p_job_id and status in ('pending','processing');
  if v_pending=0 then
    select count(*) into v_failed from private.vk_photo_publish_items where job_id=p_job_id and status='failed';
    update private.vk_photo_publish_jobs set status=case when v_failed>0 then 'completed_with_errors' else 'completed' end,worker_lock_until=null,updated_at=now() where id=p_job_id;
    delete from vault.secrets where id=j.token_secret_id;
  end if;
  return true;
end $$;

create or replace function public.vk_photo_publish_status(p_job_id uuid,p_job_key text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare j private.vk_photo_publish_jobs%rowtype;
begin
  select * into j from private.vk_photo_publish_jobs where id=p_job_id and job_key_hash=encode(extensions.digest(convert_to(p_job_key,'UTF8'),'sha256'),'hex');
  if not found then raise exception 'Publication task not found'; end if;
  return jsonb_build_object('job_id',j.id,'status',j.status,'total',j.total,'processed',j.processed,'published_photos',j.published_photos,
    'failed_photos',j.failed_photos,'published_posts',j.published_posts,'next_publish_at',j.next_publish_at,'error',j.error_message,
    'target_group_id',j.target_group_id,'photos_per_post',j.photos_per_post,'interval_seconds',j.interval_seconds);
end $$;

create or replace function public.vk_photo_publish_cancel(p_job_id uuid,p_job_key text)
returns boolean language plpgsql security definer set search_path=''
as $$
declare j private.vk_photo_publish_jobs%rowtype;
begin
  select * into j from private.vk_photo_publish_jobs where id=p_job_id and job_key_hash=encode(extensions.digest(convert_to(p_job_key,'UTF8'),'sha256'),'hex') for update;
  if not found then raise exception 'Publication task not found'; end if;
  if j.status in ('queued','running') then
    update private.vk_photo_publish_jobs set status='cancelled',worker_lock_until=null,post_guid=null,updated_at=now() where id=p_job_id;
    update private.vk_photo_publish_items set status='pending',updated_at=now() where job_id=p_job_id and status='processing';
    delete from vault.secrets where id=j.token_secret_id;
  end if;
  return true;
end $$;

revoke all on function public.vk_photo_publish_create(text,bigint,bigint,jsonb,integer,integer,text,text) from public,anon,authenticated;
revoke all on function public.vk_photo_publish_claim() from public,anon,authenticated;
revoke all on function public.vk_photo_publish_finish(uuid,bigint[],boolean,bigint,text,boolean) from public,anon,authenticated;
revoke all on function public.vk_photo_publish_status(uuid,text) from public,anon,authenticated;
revoke all on function public.vk_photo_publish_cancel(uuid,text) from public,anon,authenticated;
grant execute on function public.vk_photo_publish_create(text,bigint,bigint,jsonb,integer,integer,text,text) to service_role;
grant execute on function public.vk_photo_publish_claim() to service_role;
grant execute on function public.vk_photo_publish_finish(uuid,bigint[],boolean,bigint,text,boolean) to service_role;
grant execute on function public.vk_photo_publish_status(uuid,text) to service_role;
grant execute on function public.vk_photo_publish_cancel(uuid,text) to service_role;
