alter table private.vk_photo_scans add column if not exists max_items integer;
alter table private.vk_photo_scans drop constraint if exists vk_photo_scans_max_items_check;
alter table private.vk_photo_scans add constraint vk_photo_scans_max_items_check check (max_items is null or max_items > 0);

drop function if exists public.vk_photo_scan_create(text,bigint,bigint,text,bigint,bigint);
create function public.vk_photo_scan_create(
 p_token text,p_vk_user_id bigint,p_owner_id bigint,p_source_type text,
 p_album_id bigint default null,p_post_id bigint default null,p_max_items integer default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid:=gen_random_uuid(); v_key text:=gen_random_uuid()::text||gen_random_uuid()::text; v_secret uuid;
begin
 if p_token is null or length(p_token)<10 or length(p_token)>4096 then raise exception 'Invalid VK token'; end if;
 if p_vk_user_id<=0 or p_owner_id=0 then raise exception 'Invalid user or source ID'; end if;
 if p_source_type not in ('album','wall','post') then raise exception 'Invalid source type'; end if;
 if p_source_type='album' and (p_album_id is null or p_album_id<=0) then raise exception 'Invalid album ID'; end if;
 if p_source_type='post' and (p_post_id is null or p_post_id<=0) then raise exception 'Invalid post ID'; end if;
 if p_source_type='wall' and (p_max_items is null or p_max_items<1) then raise exception 'A positive wall post limit is required'; end if;
 if exists(select 1 from private.vk_photo_scans where vk_user_id=p_vk_user_id and status in ('queued','running')) then raise exception 'A scan is already active for this VK account'; end if;
 v_secret:=vault.create_secret(p_token,'vk-scan-'||v_id::text,'Temporary VK token for background scan; deleted at completion');
 insert into private.vk_photo_scans(id,vk_user_id,owner_id,source_type,album_id,post_id,token_secret_id,scan_key_hash,max_items)
 values(v_id,p_vk_user_id,p_owner_id,p_source_type,p_album_id,p_post_id,v_secret,encode(extensions.digest(convert_to(v_key,'UTF8'),'sha256'),'hex'),p_max_items);
 return jsonb_build_object('scan_id',v_id,'scan_key',v_key,'status','queued','max_items',p_max_items);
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
 return jsonb_build_object('scan_id',s.id,'vk_user_id',s.vk_user_id,'owner_id',s.owner_id,'source_type',s.source_type,'album_id',s.album_id,'post_id',s.post_id,'max_items',s.max_items,'offset',s.next_offset,'token',v_token);
end $$;

revoke all on function public.vk_photo_scan_create(text,bigint,bigint,text,bigint,bigint,integer) from public,anon,authenticated;
grant execute on function public.vk_photo_scan_create(text,bigint,bigint,text,bigint,bigint,integer) to service_role;
revoke all on function public.vk_photo_scan_claim() from public,anon,authenticated;
grant execute on function public.vk_photo_scan_claim() to service_role;