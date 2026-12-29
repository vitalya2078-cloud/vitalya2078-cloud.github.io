-- Add bounded retry handling for transient VK scan timeouts.
alter table private.vk_photo_scans
  add column if not exists retry_count smallint not null default 0;

create or replace function public.vk_photo_scan_claim()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s private.vk_photo_scans%rowtype;
  v_token text;
begin
  select * into s
  from private.vk_photo_scans
  where status in ('queued','running')
    and coalesce(worker_lock_until,'-infinity'::timestamptz)<now()
  order by created_at
  for update skip locked
  limit 1;

  if not found then return null; end if;

  update private.vk_photo_scans
  set status='running',
      worker_lock_until=now()+interval '45 seconds',
      updated_at=now()
  where id=s.id;

  select decrypted_secret into v_token
  from vault.decrypted_secrets
  where id=s.token_secret_id;

  return jsonb_build_object(
    'scan_id',s.id,
    'vk_user_id',s.vk_user_id,
    'owner_id',s.owner_id,
    'source_type',s.source_type,
    'album_id',s.album_id,
    'post_id',s.post_id,
    'offset',s.next_offset,
    'retry_count',s.retry_count,
    'token',v_token
  );
end;
$$;

create or replace function public.vk_photo_scan_finish(
  p_scan_id uuid,
  p_next_offset integer,
  p_total_items integer,
  p_photos jsonb,
  p_done boolean,
  p_error text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  s private.vk_photo_scans%rowtype;
  v_count integer;
  v_retry_count smallint;
  v_status text;
begin
  select * into s
  from private.vk_photo_scans
  where id=p_scan_id
  for update;

  if not found then return false; end if;
  if s.status='cancelled' then return true; end if;

  if p_error is not null then
    update private.vk_photo_scans
    set status='failed',
        error_message=left(p_error,1000),
        worker_lock_until=null,
        updated_at=now()
    where id=p_scan_id;
    delete from vault.secrets where id=s.token_secret_id;
    return true;
  end if;

  if jsonb_typeof(coalesce(p_photos,'[]'::jsonb))<>'array' then
    raise exception 'Invalid photo batch';
  end if;

  -- Retry sentinel: empty photo array, no total, and p_done=false.
  -- Keep next_offset unchanged; after five consecutive failures, stop safely.
  if not p_done and p_total_items is null and jsonb_array_length(coalesce(p_photos,'[]'::jsonb))=0 then
    update private.vk_photo_scans
    set retry_count=retry_count+1,
        status=case when retry_count+1>=5 then 'failed' else 'running' end,
        error_message=case when retry_count+1>=5 then 'VK scan timed out repeatedly after 5 attempts.' else null end,
        worker_lock_until=null,
        updated_at=now()
    where id=p_scan_id
    returning retry_count,status into v_retry_count,v_status;

    if v_status='failed' then
      delete from vault.secrets where id=s.token_secret_id;
    end if;
    return true;
  end if;

  insert into private.vk_photo_scan_items(scan_id,source_owner_id,source_photo_id,access_key)
  select p_scan_id,
         (x->>'owner_id')::bigint,
         (x->>'id')::bigint,
         nullif(x->>'access_key','')
  from jsonb_array_elements(coalesce(p_photos,'[]'::jsonb)) x
  where (x->>'id') ~ '^[0-9]+$'
  on conflict(scan_id,source_owner_id,source_photo_id) do nothing;

  select count(*) into v_count
  from private.vk_photo_scan_items
  where scan_id=p_scan_id;

  update private.vk_photo_scans
  set next_offset=p_next_offset,
      total_items=coalesce(p_total_items,total_items),
      processed_items=p_next_offset,
      photo_count=v_count,
      retry_count=0,
      error_message=null,
      status=case when p_done then 'completed' else 'running' end,
      worker_lock_until=null,
      updated_at=now()
  where id=p_scan_id;

  if p_done then
    delete from vault.secrets where id=s.token_secret_id;
  end if;

  return true;
end;
$$;

revoke all on function public.vk_photo_scan_claim() from public,anon,authenticated;
revoke all on function public.vk_photo_scan_finish(uuid,integer,integer,jsonb,boolean,text) from public,anon,authenticated;
grant execute on function public.vk_photo_scan_claim() to service_role;
grant execute on function public.vk_photo_scan_finish(uuid,integer,integer,jsonb,boolean,text) to service_role;
