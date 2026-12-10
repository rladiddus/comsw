-- 방학 특강 공개 자료에는 그 특강에 넣은 과목만(사용자 요청 2026-12-10).
-- 강사가 방학 특강으로 낸 커리큘럼이라도 그 특강 과목 구성(vacation_set_subjects)에 없는 과목(예: 웹툰)은
-- 홈페이지 방학 특강 알약·상세에 나오지 않게 한다. 자료는 그대로(과목을 특강에 넣으면 다시 나옴).
create temp table v4_was_clean as select not comsw_private.v4_differs() as clean;

alter function public.comsw_build_rows() rename to comsw_build_rows_before_vacation_linked;
create function public.comsw_build_rows() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(r order by o), '[]'::jsonb)
  from jsonb_array_elements(comsw_build_rows_before_vacation_linked()) with ordinality e(r, o)
  where not (r ->> 'source_id' = 'instructor_curriculum'
    and exists(select 1 from curriculum_sets cs where cs.is_vacation and cs.name = r ->> 'sheet_name')
    and not exists(select 1 from curriculum_sets cs join vacation_set_subjects l on l.set_id = cs.id join subjects sj on sj.id = l.subject_id
                   where cs.is_vacation and cs.name = r ->> 'sheet_name' and sj.name = r #>> '{data,values,1}'))
$$;
revoke execute on function public.comsw_build_rows() from public, anon, authenticated;
revoke execute on function public.comsw_build_rows_before_vacation_linked() from public, anon, authenticated;

-- 공개 자료가 바뀐다(특강에 없는 과목 줄이 빠짐). 실행 전 깨끗했으면 바로 다시 공개(안 그러면 V4 저장이 멈춤).
do $$
begin
  if (select clean from v4_was_clean) and exists(select 1 from public.site_snapshots) then
    insert into public.site_snapshots(published_by, rows) values ('v4-migration', public.comsw_build_rows());
  else
    raise notice '반영하지 않은 다른 변경이 있어 바로 공개하지 않았습니다. V4 위쪽 안내의 [같이 반영]을 눌러주세요';
  end if;
end $$;
drop table v4_was_clean;
