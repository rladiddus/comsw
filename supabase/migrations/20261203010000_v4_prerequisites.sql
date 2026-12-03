-- 선수강 과목(2026-12-03 사용자 요청). 운영 DB에는 사용자가 직접 실행한다. 20261127010000 다음.
--   학과·과목 과목 팝업 [선수강 과목 추가]에서 로드맵 앞 과목 중 고른다(고를 수 있는 과목은 화면이 정함).
--   과목마다 한 목록(학과와 상관없이). 저장하면 그 건만 바로 공개.
--   공개 자료 전체수업 행 27번째 칸(인덱스 26) = 선수강 과목 이름들(줄바꿈으로 구분, 없으면 '').
--   홈페이지 로드맵 과목 팝업이 제목 아래 '선수강 과목'으로 보여 준다.
create table public.subject_prerequisites (
  subject_id uuid not null references public.subjects on delete cascade,
  prereq_id uuid not null references public.subjects on delete cascade,
  sort_order int not null default 0,
  primary key (subject_id, prereq_id),
  check (subject_id <> prereq_id)
);
grant select on public.subject_prerequisites to authenticated;
alter table public.subject_prerequisites enable row level security;
create policy staff_read on public.subject_prerequisites for select to authenticated
  using (public.comsw_role() in ('admin', 'head', 'observer'));

-- p_prereqs: 고른 과목 id(보여 줄 순서대로). 빈 배열이면 모두 뺀다.
create function public.comsw_v4_save_prereqs(p_subject uuid, p_prereqs uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform comsw_private.v4_guard();
  if not exists(select 1 from public.subjects where id = p_subject and deleted_at is null) then
    raise exception '과목이 없거나 삭제되었습니다' using errcode = 'P0001';
  end if;
  if coalesce(cardinality(p_prereqs), 0) > 30 or exists(
    select 1 from unnest(coalesce(p_prereqs, '{}')) x
    where x is null or x = p_subject or not exists(select 1 from public.subjects s where s.id = x and s.deleted_at is null)) then
    raise exception '선수강 과목을 확인해주세요' using errcode = 'P0001';
  end if;
  delete from public.subject_prerequisites where subject_id = p_subject;
  insert into public.subject_prerequisites(subject_id, prereq_id, sort_order)
    select p_subject, x, min(n) from unnest(coalesce(p_prereqs, '{}')) with ordinality u(x, n) group by x;
  perform comsw_private.v4_publish();
end $$;
revoke all on function public.comsw_v4_save_prereqs(uuid, uuid[]) from public, anon;
grant execute on function public.comsw_v4_save_prereqs(uuid, uuid[]) to authenticated;

create temp table v4_was_clean as select not comsw_private.v4_differs() as clean;

alter function public.comsw_build_rows() rename to comsw_build_rows_before_prereqs;
create function public.comsw_build_rows() returns jsonb
language sql stable security definer set search_path = public as $$
  with pre as (
    select s.name, string_agg(p.name, E'\n' order by sp.sort_order, p.name) names
    from subject_prerequisites sp join subjects s on s.id = sp.subject_id join subjects p on p.id = sp.prereq_id
    where s.deleted_at is null and not s.is_vacation and p.deleted_at is null
    group by s.name
  )
  select coalesce(jsonb_agg(
    case when r ->> 'sheet_name' = '컴수원_전체수업' then
      jsonb_set(r, '{data,values}', (r #> '{data,values}') || to_jsonb(coalesce(
        (select pre.names from pre where pre.name = r #>> '{data,values,2}'), '')))
    else r end order by o), '[]'::jsonb)
  from jsonb_array_elements(comsw_build_rows_before_prereqs()) with ordinality e(r, o)
$$;
revoke execute on function public.comsw_build_rows() from public, anon, authenticated;
revoke execute on function public.comsw_build_rows_before_prereqs() from public, anon, authenticated;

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
