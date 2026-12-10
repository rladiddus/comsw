-- V4 학과 추가(2026-12-10): 새 학과는 홈페이지에 비공개로 만든다(is_active = false).
-- 과목을 넣고 학과 구성의 공개 스위치를 켠 뒤 오른쪽 아래 창 [사이트 적용]으로 공개한다.
-- 이름 수정은 그대로(학과명 수정도 화면에서는 오른쪽 아래 창을 거쳐 이 함수를 부름).
create or replace function public.comsw_v4_save_department(p_id uuid, p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid := p_id; n text := btrim(coalesce(p_name, ''));
begin
  perform comsw_private.v4_guard();
  if length(n) not between 1 and 40 then raise exception '학과 이름을 확인해주세요(1~40자)' using errcode = 'P0001'; end if;
  if exists(select 1 from public.departments where name = n and id is distinct from v) then
    raise exception '같은 이름의 학과가 있습니다' using errcode = 'P0001';
  end if;
  if v is null then
    insert into public.departments(name, sort_order, is_active) values (n, (select coalesce(max(sort_order), -1) + 1 from public.departments), false)
      returning id into v;
    if not exists(select 1 from public.curriculum_sets where name = n) then
      insert into public.curriculum_sets(name, department_id, sort_order)
        values (n, v, (select coalesce(max(sort_order), -1) + 1 from public.curriculum_sets));
    end if;
  else
    update public.departments set name = n where id = v;
    if not found then raise exception '학과가 없습니다' using errcode = 'P0001'; end if;
  end if;
  perform comsw_private.v4_publish();
  return v;
end $$;

revoke all on function public.comsw_v4_save_department(uuid, text) from public, anon;
grant execute on function public.comsw_v4_save_department(uuid, text) to authenticated;
