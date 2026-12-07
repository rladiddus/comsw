-- 태블릿 메인 화면(2026-12-07 사용자 요청). 운영 DB에는 사용자가 직접 실행한다. 20261204010000 다음.
--   사이트 편집 > 메인 화면에서 [PC] / [태블릿]을 골라 따로 고친다. 태블릿 항목은 새 표 main_media_tablet.
--   공개 자료에 '메인 페이지_태블릿' 시트(A 주소, B 문구, C 사용 — '메인 페이지' A–C와 같은 모양)를 더한다.
--   index_tablet.html은 이 시트에 사용 중인 항목이 있으면 그것을, 없으면 지금처럼 PC 메인 항목을 보여 준다.
create table public.main_media_tablet (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  caption text,
  is_active boolean not null default true,
  sort_order int
);
grant select, insert, update, delete on public.main_media_tablet to authenticated;
alter table public.main_media_tablet enable row level security;
create policy staff_all on public.main_media_tablet for all to authenticated
  using (public.comsw_role() in ('admin', 'head')) with check (public.comsw_role() in ('admin', 'head'));
create policy observer_read on public.main_media_tablet for select to authenticated using (public.comsw_role() = 'observer');

-- 사이트 편집 저장: p_tab = 'main_tablet'만 여기서, 나머지 탭은 원래 함수 그대로.
alter function public.comsw_v4_save_site(text, jsonb) rename to comsw_v4_save_site_before_tablet;
alter function public.comsw_v4_save_site_before_tablet(text, jsonb) set schema comsw_private;
revoke all on function comsw_private.comsw_v4_save_site_before_tablet(text, jsonb) from public, anon, authenticated;

create function public.comsw_v4_save_site(p_tab text, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare x jsonb; n int := 0; keep uuid[] := '{}'; nid uuid;
begin
  if p_tab is distinct from 'main_tablet' then
    perform comsw_private.comsw_v4_save_site_before_tablet(p_tab, p);
    return;
  end if;
  perform comsw_private.v4_guard();
  for x in select * from jsonb_array_elements(coalesce(p->'items', '[]'::jsonb)) loop
    if not comsw_private.v4_https(x->>'url') or coalesce(x->>'url', '') = '' then raise exception '메인 이미지·영상 주소(http(s))를 확인해주세요' using errcode = 'P0001'; end if;
    if nullif(x->>'id', '') is null then
      insert into public.main_media_tablet(url, caption, is_active, sort_order) values (x->>'url', x->>'caption', coalesce((x->>'is_active')::boolean, true), n) returning id into nid;
      keep := keep || nid;
    else
      update public.main_media_tablet set url = x->>'url', caption = x->>'caption', is_active = coalesce((x->>'is_active')::boolean, true), sort_order = n
        where id = (x->>'id')::uuid;
      if not found then raise exception '태블릿 메인 항목이 없습니다. 새로고침 후 다시 해주세요' using errcode = 'P0001'; end if;
      keep := keep || (x->>'id')::uuid;
    end if;
    n := n + 1;
  end loop;
  delete from public.main_media_tablet where id <> all(keep);
  perform comsw_private.v4_publish();
end $$;
revoke all on function public.comsw_v4_save_site(text, jsonb) from public, anon;
grant execute on function public.comsw_v4_save_site(text, jsonb) to authenticated;

create temp table v4_was_clean as select not comsw_private.v4_differs() as clean;

alter function public.comsw_build_rows() rename to comsw_build_rows_before_tablet;
create function public.comsw_build_rows() returns jsonb
language sql stable security definer set search_path = public as $$
  select comsw_build_rows_before_tablet() || comsw_sheet('main', '메인 페이지_태블릿', (
    select coalesce(jsonb_agg(jsonb_build_array(url, coalesce(caption, ''), is_active::text) order by sort_order nulls last, url), '[]'::jsonb)
    from main_media_tablet))
$$;
revoke execute on function public.comsw_build_rows() from public, anon, authenticated;
revoke execute on function public.comsw_build_rows_before_tablet() from public, anon, authenticated;

-- 공개 자료 모양(시트 하나)이 바뀌었다. 실행 전 깨끗했으면 바로 다시 공개(안 그러면 V4 저장이 멈춤).
do $$
begin
  if (select clean from v4_was_clean) and exists(select 1 from public.site_snapshots) then
    insert into public.site_snapshots(published_by, rows) values ('v4-migration', public.comsw_build_rows());
  else
    raise notice '반영하지 않은 다른 변경이 있어 바로 공개하지 않았습니다. V4 위쪽 안내의 [같이 반영]을 눌러주세요';
  end if;
end $$;
drop table v4_was_clean;
