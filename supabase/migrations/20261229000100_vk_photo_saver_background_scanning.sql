-- Durable server-side scanning for VK Photo Saver.
create table if not exists private.vk_photo_scans (
 id uuid primary key, vk_user_id bigint not null, owner_id bigint not null,
 source_type text not null check (source_type in ('album','wall','post')),
 album_id bigint, post_id bigint, token_secret_id uuid not null, scan_key_hash text not null,
 status text not null default 'queued' check (status in ('queued','running','completed','failed','cancelled')),
 total_items integer, processed_items integer not null default 0, photo_count integer not null default 0,
 next_offset integer not null default 0, error_message text, worker_lock_until timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists private.vk_photo_scan_items (
 id bigserial primary key, scan_id uuid not null references private.vk_photo_scans(id) on delete cascade,
 source_owner_id bigint not null, source_photo_id bigint not null, access_key text,
 unique(scan_id,source_owner_id,source_photo_id)
);
create index if not exists vk_photo_scans_worker_idx on private.vk_photo_scans(status,worker_lock_until,created_at);

create or replace function public.vk_photo_scan_create(p_token text,p_vk_user_id bigint,p_owner_id bigint,p_source_type text,p_album_id bigint default null,p_post_id bigint default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid:=gen_random_uuid(); v_key text:=gen_random_uuid()::text||gen_random_uuid()::text; v_secret uuid;
begin
 if p_token is null or length(p_token)<10 or length(p_token)>4096 then raise exception 'Invalid VK token'; end if;
 if p_vk_user_id<=0 or p_owner_id=0 then raise exception 'Invalid user or source ID'; end if;
 if p_source_type not in ('album','wall','post') then raise exception 'Invalid source type'; end if;
 if p_source_type='album' and (p_album_id is null or p_album_id<=0) then raise exception 'Invalid album ID'; end if;
 if p_source_type='post' and (p_post_id is null or p_post_id<=0) then raise exception 'Invalid post ID'; end if;
 if exists(select 1 from private.vk_photo_scans where vk_user_id=p_vk_user_id and status in ('queued','running')) then raise exception 'A scan is already active for this VK account'; end if;
 v_secret:=vault.create_secret(p_token,'vk-scan-'||v_id::text,'Temporary VK token for background scan; deleted at completion');
 insert into private.vk_photo_scans(id,vk_user_id,owner_id,source_type,album_id,post_id,token_secret_id,scan_key_hash)
 values(v_id,p_vk_user_id,p_owner_id,p_source_type,p_album_id,p_post_id,v_secret,encode(extensions.digest(convert_to(v_key,'UTF8'),'sha256'),'hex'));
 return jsonb_build_object('scan_id',v_id,'scan_key',v_key,'status','queued');
end $$;

create or replace function public.vk_photo_scan_claim()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s private.vk_photo_scans%rowtype; v_token text;
begin
 select * into s from private.vk_photo_scans where status in ('queued','running') and coalesce(worker_lock_until,'-infinity'::timestamptz)<now()
 order by created_at for update skip locked limit 1;
 if not found then return null; end if;
 update private.vk_photo_scans set status='running',worker_lock_until=now()+interval '45 seconds',updated_at=now() where id=s.id;
 select decrypted_secret into v_token from vault.decrypted_secrets where id=s.token_secret_id;
 return jsonb_build_object('scan_id',s.id,'vk_user_id',s.vk_user_id,'owner_id',s.owner_id,'source_type',s.source_type,'album_id',s.album_id,'post_id',s.post_id,'offset',s.next_offset,'token',v_token);
end $$;

create or replace function public.vk_photo_scan_finish(p_scan_id uuid,p_next_offset integer,p_total_items integer,p_photos jsonb,p_done boolean,p_error text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare s private.vk_photo_scans%rowtype; v_count integer;
begin
 select * into s from private.vk_photo_scans where id=p_scan_id for update;
 if not found then return false; end if;
 if s.status='cancelled' then return true; end if;
 if p_error is not null then
  update private.vk_photo_scans set status='failed',error_message=left(p_error,1000),worker_lock_until=null,updated_at=now() where id=p_scan_id;
  delete from vault.secrets where id=s.token_secret_id; return true;
 end if;
 if jsonb_typeof(coalesce(p_photos,'[]'::jsonb))<>'array' then raise exception 'Invalid photo batch'; end if;
 insert into private.vk_photo_scan_items(scan_id,source_owner_id,source_photo_id,access_key)
 select p_scan_id,(x->>'owner_id')::bigint,(x->>'id')::bigint,nullif(x->>'access_key','')
 from jsonb_array_elements(coalesce(p_photos,'[]'::jsonb)) x
 where (x->>'id') ~ '^[0-9]+$'
 on conflict(scan_id,source_owner_id,source_photo_id) do nothing;
 select count(*) into v_count from private.vk_photo_scan_items where scan_id=p_scan_id;
 update private.vk_photo_scans set next_offset=p_next_offset,total_items=p_total_items,processed_items=p_next_offset,
 photo_count=v_count,status=case when p_done then 'completed' else 'running' end,worker_lock_until=null,updated_at=now() where id=p_scan_id;
 if p_done then delete from vault.secrets where id=s.token_secret_id; end if;
 return true;
end $$;

create or replace function public.vk_photo_scan_status(p_scan_id uuid,p_scan_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s private.vk_photo_scans%rowtype;
begin
 select * into s from private.vk_photo_scans where id=p_scan_id and scan_key_hash=encode(extensions.digest(convert_to(p_scan_key,'UTF8'),'sha256'),'hex');
 if not found then raise exception 'Scan not found'; end if;
 return jsonb_build_object('scan_id',s.id,'status',s.status,'total_items',s.total_items,'processed_items',s.processed_items,'photo_count',s.photo_count,'error',s.error_message,'updated_at',s.updated_at);
end $$;

create or replace function public.vk_photo_scan_results(p_scan_id uuid,p_scan_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
 if not exists(select 1 from private.vk_photo_scans where id=p_scan_id and scan_key_hash=encode(extensions.digest(convert_to(p_scan_key,'UTF8'),'sha256'),'hex') and status='completed') then raise exception 'Scan is not complete or key is invalid'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('owner_id',source_owner_id,'id',source_photo_id,'access_key',access_key) order by id),'[]'::jsonb) into v from private.vk_photo_scan_items where scan_id=p_scan_id;
 return v;
end $$;

create or replace function public.vk_photo_scan_cancel(p_scan_id uuid,p_scan_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare s private.vk_photo_scans%rowtype;
begin
 select * into s from private.vk_photo_scans where id=p_scan_id and scan_key_hash=encode(extensions.digest(convert_to(p_scan_key,'UTF8'),'sha256'),'hex') for update;
 if not found then raise exception 'Scan not found'; end if;
 if s.status in ('queued','running') then update private.vk_photo_scans set status='cancelled',worker_lock_until=null,updated_at=now() where id=p_scan_id; delete from vault.secrets where id=s.token_secret_id; end if;
 return true;
end $$;

revoke all on function public.vk_photo_scan_create(text,bigint,bigint,text,bigint,bigint) from public,anon,authenticated;
revoke all on function public.vk_photo_scan_claim() from public,anon,authenticated;
revoke all on function public.vk_photo_scan_finish(uuid,integer,integer,jsonb,boolean,text) from public,anon,authenticated;
revoke all on function public.vk_photo_scan_status(uuid,text) from public,anon,authenticated;
revoke all on function public.vk_photo_scan_results(uuid,text) from public,anon,authenticated;
revoke all on function public.vk_photo_scan_cancel(uuid,text) from public,anon,authenticated;
grant execute on function public.vk_photo_scan_create(text,bigint,bigint,text,bigint,bigint) to service_role;
grant execute on function public.vk_photo_scan_claim() to service_role;
grant execute on function public.vk_photo_scan_finish(uuid,integer,integer,jsonb,boolean,text) to service_role;
grant execute on function public.vk_photo_scan_status(uuid,text) to service_role;
grant execute on function public.vk_photo_scan_results(uuid,text) to service_role;
grant execute on function public.vk_photo_scan_cancel(uuid,text) to service_role;
