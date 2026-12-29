-- Preserve the last known total when a scan page is retried after a transient timeout.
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

revoke all on function public.vk_photo_scan_finish(uuid,integer,integer,jsonb,boolean,text) from public,anon,authenticated;
grant execute on function public.vk_photo_scan_finish(uuid,integer,integer,jsonb,boolean,text) to service_role;
