-- 로드맵 꾸미기(2026-12-07 사용자 요청). 운영 DB에는 사용자가 직접 실행한다. 20261207010000 다음.
--   사이트 편집 > 로드맵: Main color A(제목·'실무 맞춤형' 알약·막대 끝), Main color B('기초부터 취업까지' 알약·막대 시작), 오른쪽 위 로고.
--   site_settings: roadmap_color_a, roadmap_color_b(#RRGGBB, 비우면 기본색), roadmap_logo_url(원래 있던 키, 공개 '메인 페이지' J열).
--   공개 자료에 '로드맵 설정' 시트 한 줄(A = color A, B = color B)을 더한다.

-- 사이트 편집 저장: p_tab = 'roadmap'만 여기서, 나머지 탭은 원래 함수 그대로.
alter function public.comsw_v4_save_site(text, jsonb) rename to comsw_v4_save_site_before_roadmap;
alter function public.comsw_v4_save_site_before_roadmap(text, jsonb) set schema comsw_private;
revoke all on function comsw_private.comsw_v4_save_site_before_roadmap(text, jsonb) from public, anon, authenticated;

create function public.comsw_v4_save_site(p_tab text, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare k text; v text;
begin
  if p_tab is distinct from 'roadmap' then
    perform comsw_private.comsw_v4_save_site_before_roadmap(p_tab, p);
    return;
  end if;
  perform comsw_private.v4_guard();
  foreach k in array array['color_a', 'color_b'] loop
    v := coalesce(p->>k, '');
    if v <> '' and v !~ '^#[0-9A-Fa-f]{6}$' then raise exception '색은 #RRGGBB 모양이어야 합니다' using errcode = 'P0001'; end if;
  end loop;
  if not comsw_private.v4_https(p->>'logo_url') then raise exception '로고 이미지 주소(http(s))를 확인해주세요' using errcode = 'P0001'; end if;
  insert into public.site_settings(key, value) values
    ('roadmap_color_a', upper(coalesce(p->>'color_a', ''))),
    ('roadmap_color_b', upper(coalesce(p->>'color_b', ''))),
    ('roadmap_logo_url', coalesce(p->>'logo_url', ''))
  on conflict (key) do update set value = excluded.value;
  perform comsw_private.v4_publish();
end $$;
revoke all on function public.comsw_v4_save_site(text, jsonb) from public, anon;
grant execute on function public.comsw_v4_save_site(text, jsonb) to authenticated;

create temp table v4_was_clean as select not comsw_private.v4_differs() as clean;

alter function public.comsw_build_rows() rename to comsw_build_rows_before_roadmap;
create function public.comsw_build_rows() returns jsonb
language sql stable security definer set search_path = public as $$
  select comsw_build_rows_before_roadmap() || comsw_sheet('main', '로드맵 설정', jsonb_build_array(jsonb_build_array(
    coalesce((select value from site_settings where key = 'roadmap_color_a'), ''),
    coalesce((select value from site_settings where key = 'roadmap_color_b'), ''))))
$$;
revoke execute on function public.comsw_build_rows() from public, anon, authenticated;
revoke execute on function public.comsw_build_rows_before_roadmap() from public, anon, authenticated;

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
