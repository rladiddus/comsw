-- 방학 특강 과목 순서(사용자 요청 2026-12-10): V4 방학 특강 왼쪽 목록을 끌어 정한 순서대로 홈페이지 알약이 나온다.
-- ① vacation_set_subjects.sort_order: 처음 값은 지금 관리 화면과 같게(한글 이름 먼저, 그다음 가나다·ABC).
-- ② comsw_v4_save_vacation: p_subjects 배열 순서 = 과목 순서.
-- ③ 공개 자료: 방학 특강 시트 줄을 과목 순서대로 다시 번호(홈페이지는 row_number 순으로 읽음). 특강에 없는 과목 줄 빼기는 그대로.
create temp table v4_was_clean as select not comsw_private.v4_differs() as clean;

alter table public.vacation_set_subjects add column sort_order int;
update public.vacation_set_subjects l set sort_order = x.n
from (select l2.set_id, l2.subject_id, row_number() over (partition by l2.set_id order by (s.name ~ '^[A-Za-z0-9]'), s.name) n
      from public.vacation_set_subjects l2 join public.subjects s on s.id = l2.subject_id) x
where x.set_id = l.set_id and x.subject_id = l.subject_id;

create or replace function public.comsw_v4_save_vacation(p_id uuid, p_name text, p_subjects uuid[], p_show boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid := p_id;
begin
  perform comsw_private.v4_guard();
  if length(btrim(coalesce(p_name, ''))) not between 1 and 80 then raise exception '특강 이름을 확인해주세요' using errcode = 'P0001'; end if;
  if v is null then
    insert into public.curriculum_sets(name, is_vacation, sort_order)
      values (btrim(p_name), true, (select coalesce(max(sort_order), -1) + 1 from public.curriculum_sets)) returning id into v;
  else
    update public.curriculum_sets set name = btrim(p_name) where id = v and is_vacation;
    if not found then raise exception '방학 특강이 없습니다' using errcode = 'P0001'; end if;
  end if;
  if exists(select 1 from unnest(coalesce(p_subjects, '{}')) x where not exists(select 1 from public.subjects where id = x and deleted_at is null)) then
    raise exception '없거나 삭제된 과목이 있습니다' using errcode = 'P0001';
  end if;
  delete from public.vacation_set_subjects where set_id = v and subject_id <> all(coalesce(p_subjects, '{}'));
  insert into public.vacation_set_subjects(set_id, subject_id, sort_order)
    select v, x, min(n) from unnest(coalesce(p_subjects, '{}')) with ordinality u(x, n) group by x
  on conflict (set_id, subject_id) do update set sort_order = excluded.sort_order;
  if p_show then
    insert into public.site_settings(key, value) values ('vacation_set_id', v::text)
      on conflict (key) do update set value = excluded.value;
  end if;
  perform comsw_private.v4_publish();
  return v;
end $$;

create or replace function public.comsw_build_rows() returns jsonb
language sql stable security definer set search_path = public as $$
  with src as (
    select r, o, l.sort_order so, (cs.id is not null) vac, (l.set_id is not null) linked
    from jsonb_array_elements(comsw_build_rows_before_vacation_linked()) with ordinality e(r, o)
    left join curriculum_sets cs on r ->> 'source_id' = 'instructor_curriculum' and cs.is_vacation and cs.name = r ->> 'sheet_name'
    left join lateral (select vl.set_id, vl.sort_order from vacation_set_subjects vl join subjects sj on sj.id = vl.subject_id
                       where vl.set_id = cs.id and sj.name = r #>> '{data,values,1}' limit 1) l on true
  ), kept as (
    select r, o, vac, row_number() over (partition by r ->> 'sheet_name', vac order by so nulls last, r #>> '{data,values,1}', o) + 1 rn
    from src where not (vac and not linked)
  )
  select coalesce(jsonb_agg(case when vac then jsonb_set(r, '{row_number}', to_jsonb(rn)) else r end order by o), '[]'::jsonb)
  from kept
$$;
revoke execute on function public.comsw_build_rows() from public, anon, authenticated;

do $$
begin
  if (select clean from v4_was_clean) and exists(select 1 from public.site_snapshots) then
    insert into public.site_snapshots(published_by, rows) values ('v4-migration', public.comsw_build_rows());
  else
    raise notice '반영하지 않은 다른 변경이 있어 바로 공개하지 않았습니다. V4 위쪽 안내의 [같이 반영]을 눌러주세요';
  end if;
end $$;
drop table v4_was_clean;
