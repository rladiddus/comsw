-- 방학 특강마다 배경 이미지(사용자 요청 2026-12-10). V4 방학 특강 설정의 [배경이미지]에서 고른다.
-- 홈페이지 방학 특강 페이지 배경 = 공개 중인 특강의 배경, 없으면 예전 공통 배경(site_settings.vacation_background_url).
alter table public.curriculum_sets add column background_url text;

create function public.comsw_v4_set_vacation_background(p_id uuid, p_url text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform comsw_private.v4_guard();
  if not comsw_private.v4_https(p_url) then raise exception '배경 이미지는 http(s) 주소여야 합니다' using errcode = 'P0001'; end if;
  update public.curriculum_sets set background_url = nullif(btrim(coalesce(p_url, '')), '') where id = p_id and is_vacation;
  if not found then raise exception '방학 특강이 없습니다' using errcode = 'P0001'; end if;
  perform comsw_private.v4_publish();
end $$;
revoke all on function public.comsw_v4_set_vacation_background(uuid, text) from public, anon;
grant execute on function public.comsw_v4_set_vacation_background(uuid, text) to authenticated;

-- 메인 페이지 방학 특강 행(I = 특강 이름)의 J = 공개 중인 특강 배경(있을 때만 덮어씀)
alter function public.comsw_build_rows() rename to comsw_build_rows_before_vacation_bg;
create function public.comsw_build_rows() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(case
      when bg <> '' and r ->> 'source_id' = 'main' and r ->> 'sheet_name' = '메인 페이지' and coalesce(r #>> '{data,values,8}', '') <> ''
        then jsonb_set(r, '{data,values,9}', to_jsonb(bg))
      else r end order by o), '[]'::jsonb)
  from jsonb_array_elements(comsw_build_rows_before_vacation_bg()) with ordinality e(r, o),
       (select coalesce((select c.background_url from curriculum_sets c join site_settings s
                         on s.key = 'vacation_set_id' and c.id::text = s.value), '') bg) b
$$;
revoke execute on function public.comsw_build_rows() from public, anon, authenticated;
revoke execute on function public.comsw_build_rows_before_vacation_bg() from public, anon, authenticated;
