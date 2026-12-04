-- 대면 수업(2026-12-04 사용자 요청). 운영 DB에는 사용자가 직접 실행한다. 20261203010000 다음.
--   학과·과목 과목 팝업 제목 옆 [대면수업] 체크 → 바로 저장·공개.
--   공개 자료 전체수업 행 28번째 칸(인덱스 27) = 대면 수업이면 '1', 아니면 ''.
--   홈페이지 로드맵이 대면 수업 과목 이름을 파란색(CURRICULUM 글자색)으로 보여 준다.
alter table public.subjects add column is_offline boolean not null default false;

create function public.comsw_v4_set_offline(p_subject uuid, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform comsw_private.v4_guard();
  update public.subjects set is_offline = coalesce(p_on, false) where id = p_subject and deleted_at is null;
  if not found then
    raise exception '과목이 없거나 삭제되었습니다' using errcode = 'P0001';
  end if;
  perform comsw_private.v4_publish();
end $$;
revoke all on function public.comsw_v4_set_offline(uuid, boolean) from public, anon;
grant execute on function public.comsw_v4_set_offline(uuid, boolean) to authenticated;

create temp table v4_was_clean as select not comsw_private.v4_differs() as clean;

alter function public.comsw_build_rows() rename to comsw_build_rows_before_offline;
create function public.comsw_build_rows() returns jsonb
language sql stable security definer set search_path = public as $$
  with off as (
    select distinct name from subjects where is_offline and deleted_at is null and not is_vacation
  )
  select coalesce(jsonb_agg(
    case when r ->> 'sheet_name' = '컴수원_전체수업' then
      jsonb_set(r, '{data,values}', (r #> '{data,values}') || to_jsonb(
        case when exists(select 1 from off where off.name = r #>> '{data,values,2}') then '1' else '' end))
    else r end order by o), '[]'::jsonb)
  from jsonb_array_elements(comsw_build_rows_before_offline()) with ordinality e(r, o)
$$;
revoke execute on function public.comsw_build_rows() from public, anon, authenticated;
revoke execute on function public.comsw_build_rows_before_offline() from public, anon, authenticated;

-- 공개 자료 모양(칸 하나)이 바뀌었다. 실행 전 깨끗했으면 바로 다시 공개(안 그러면 V4 저장이 멈춤).
do $$
begin
  if (select clean from v4_was_clean) and exists(select 1 from public.site_snapshots) then
    insert into public.site_snapshots(published_by, rows) values ('v4-migration', public.comsw_build_rows());
  else
    raise notice '반영하지 않은 다른 변경이 있어 바로 공개하지 않았습니다. V4 위쪽 안내의 [같이 반영]을 눌러주세요';
  end if;
end $$;
drop table v4_was_clean;
