// V4가 DB를 읽는 곳. 화면(pages)은 supabase를 직접 부르지 않고 여기 함수만 쓴다.
// 1단계: 읽기만. select("*")라 2단계 SQL로 생기는 칸(deleted_at, 학과별 sort_order 등)도 있으면 그대로 따라온다.
// 연결(로그인 토큰을 쓰는 supabase)은 app.mjs가 시작할 때 넣는다(테스트는 가짜 DB).
import { trimEnding } from "./rules.mjs";

let db = null;
export const useDb = (client) => { db = client; };

// 옵저버(보기 전용, 2026-11-27): 저장·반영·AI·올리기는 화면에서 먼저 막는다(DB도 다시 막음).
// 읽기 DB 함수만 부를 수 있다. 민감 정보(신청자·강사 제출본·챗봇 대화·AI 프롬프트)는 DB가 옵저버에게 주지 않는다.
let readOnly = false;
export const setReadOnly = (on) => { readOnly = !!on; };
export const isReadOnly = () => readOnly;
export const READ_ONLY = "옵저버(보기 전용) 계정은 바꾸거나 저장할 수 없습니다.";
export const HIDDEN = "지금 계정에서는 볼 수 없습니다.";
const READ_RPCS = new Set(["comsw_ai_budget", "comsw_chat_budget", "comsw_v4_unpublished"]);
const guard = () => { if (readOnly) throw new Error(READ_ONLY); };

const PAGE = 1000;
// 표 전체(1000줄 넘으면 나눠 읽음). 실패하면 던진다(빈 목록으로 숨기지 않음).
export async function all(table, build = (q) => q) {
  const out = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(db.from(table).select("*")).range(from, from + PAGE - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...data);
    if (data.length < PAGE) return out;
  }
}

export const live = (subjects) => subjects.filter((s) => !s.deleted_at);
export const hasDeleteColumn = (subjects) => subjects.some((s) => "deleted_at" in s);

export async function catalog() {
  const [departments, subjects, links, sets, vacLinks] = await Promise.all([
    all("departments", (q) => q.order("sort_order", { nullsFirst: false })),
    all("subjects", (q) => q.order("sort_order", { nullsFirst: false })),
    all("subject_departments"),
    all("curriculum_sets", (q) => q.order("sort_order", { nullsFirst: false })),
    all("vacation_set_subjects"),
  ]);
  return { departments, subjects, links, sets, vacLinks, vacations: sets.filter((s) => s.is_vacation) };
}

export const weeks = (subjectIds) => all("subject_weeks", (q) => (subjectIds ? q.in("subject_id", subjectIds) : q).order("sort_order", { nullsFirst: false }));
export const curricula = (build) => all("instructor_curricula", build);
export const instructors = () => all("instructors", (q) => q.order("sort_order", { nullsFirst: false }));
export const instructorDepartments = () => all("instructor_departments");
export const instructorSubjects = (id) => all("instructor_subjects", (q) => q.eq("instructor_id", id));
export const profileDrafts = () => (readOnly ? Promise.resolve([]) : all("instructor_profile_drafts")); // 옵저버는 볼 수 없음
export const prepItems = () => all("course_prep_items", (q) => q.order("sort_order", { nullsFirst: false }));
export const materials = (build) => all("instructor_subject_materials", build);
export const seminars = () => all("seminars", (q) => q.order("sort_order", { nullsFirst: false }));
export const applications = (seminarId) => all("seminar_applications", (q) => q.eq("seminar_id", seminarId).order("created_at"));
export const applicationCounts = async () => {
  const { data, error } = await db.rpc("comsw_seminar_counts");
  if (error) throw new Error(`신청 수: ${error.message}`);
  return new Map((data ?? []).map((r) => [r.id, Number(r.applied ?? 0)]));
};
export const mainMedia = () => all("main_media", (q) => q.order("sort_order", { nullsFirst: false }));
// 태블릿 메인(20261207010000). SQL 전이면 빈 목록.
export const mainMediaTablet = () => all("main_media_tablet", (q) => q.order("sort_order", { nullsFirst: false })).catch(() => []);
export const loadingItems = () => all("loading_items", (q) => q.order("sort_order", { nullsFirst: false }));
export const menus = () => all("menus", (q) => q.order("sort_order", { nullsFirst: false }));
export const settings = () => all("site_settings");
export const myInstructor = async (uid) => (await all("instructors", (q) => q.eq("account_uid", uid)))[0] ?? null;

// DB 함수 부르기. 실패하면 DB가 준 이유로 던진다(성공으로 보이지 않게).
// 홈페이지에 반영하는 함수(V4 확정·저장·삭제·복원, [같이 반영]). 도는 동안 화면을 막는다.
const publishes = (name) => name === "comsw_publish" || (name.startsWith("comsw_v4_") && name !== "comsw_v4_unpublished");
// 누르면 바로 홈페이지까지 반영되는 함수(떠 있는 창 [사이트 적용]을 거치지 않음). 성공하면 잠깐 안내를 띄운다(2026-12-08).
const INSTANT = {
  comsw_v4_save_prereqs: "선수강 과목을 저장했습니다 · 홈페이지에 바로 반영",
  comsw_v4_set_offline: "대면 수업 표시를 저장했습니다 · 홈페이지에 바로 반영",
  comsw_v4_rename_subject: "과목 이름을 바꿨습니다 · 홈페이지에 바로 반영",
  comsw_v4_delete_subject: "과목을 삭제했습니다 · 홈페이지에 바로 반영",
  comsw_v4_restore_subject: "과목을 복원했습니다 · 학과·방학 특강에 다시 넣어주세요",
  comsw_v4_create_subject: "과목을 만들었습니다 · 학과 구성에 넣고 사이트 적용하면 홈페이지에 나옵니다",
  comsw_v4_save_department: "학과를 저장했습니다 · 홈페이지에 바로 반영",
  comsw_v4_save_instructor: "강사 정보를 저장했습니다 · 홈페이지에 바로 반영",
  comsw_v4_confirm_profile: "프로필을 확정했습니다 · 홈페이지에 바로 반영",
  comsw_v4_confirm_curriculum: "커리큘럼을 확정했습니다 · 홈페이지에 바로 반영",
  comsw_v4_save_vacation: "방학 특강을 저장했습니다 · 홈페이지에 바로 반영",
};
export const applying = { on: false }; // changes.mjs가 [사이트 적용] 하는 동안 켬
export async function call(name, args = {}) {
  if (readOnly && !READ_RPCS.has(name)) throw new Error(READ_ONLY);
  const block = publishes(name) && typeof document !== "undefined" ? (await import("./ui.mjs")).blocker("사이트에 적용 중입니다") : null;
  let res;
  try { res = await db.rpc(name, args); } finally { block?.(); }
  const { data, error } = res;
  if (error) {
    const missing = error.code === "PGRST202" || /Could not find the function/i.test(error.message ?? "");
    const pending = /반영하지 않은 다른 변경/.test(error.message ?? "");
    throw new Error(missing ? "DB 준비(V4 SQL) 전이라 아직 쓸 수 없습니다"
      : pending ? "기존 관리 화면에서 고치고 아직 홈페이지에 반영하지 않은 변경이 있어 멈췄습니다. 화면 위쪽 안내의 [같이 반영]을 누른 뒤 다시 해주세요."
      : error.message);
  }
  if (INSTANT[name] && !applying.on && typeof document !== "undefined") (await import("./ui.mjs")).toast(INSTANT[name]);
  // 저장·반영이 끝났다고 알림(하단 진행 네비가 단계 상태를 다시 확인)
  if ((publishes(name) || name === "comsw_submit_curriculum" || name === "comsw_save_my_profile") && typeof window !== "undefined") window.dispatchEvent(new Event("comsw:changed"));
  return data;
}
// 다른 곳에서 고치고 사이트에 반영하지 않은 변경이 있나(있으면 V4 확정이 멈춤). DB 준비 전이면 null.
export const unpublished = () => call("comsw_v4_unpublished").catch(() => null);
// 그 변경을 지금 공개(기존 화면 [사이트에 반영]과 같은 함수, 학과장·관리자만). V4 임시 저장은 DB 표가 아니라 섞이지 않는다.
export const publishPending = () => call("comsw_publish");

// 이미지 올리기: 기존 규칙(PNG·JPG·WEBP, 20MB, 브라우저에서 줄여 보냄)과 서버 함수 그대로. 성공해야 주소를 돌려준다.
export async function upload(file, kind = "curriculum") {
  guard();
  const { validateImage, shrinkImage } = await import("../../admin/js/image-upload.mjs");
  const { getServices } = await import("../../admin/js/services.mjs");
  validateImage(file);
  const svc = getServices();
  if (!svc.upload) throw new Error("다시 로그인해주세요");
  // 커리큘럼 이미지: 사이트 카드(세로 직사각형) 썸네일 영역을 고르고 원본을 올린다 → 주소 뒤 '#crop=…'(크게 보기는 원본)
  let fragment = "";
  if (kind === "curriculum") {
    const { chooseThumbnail } = await import("../../admin/js/image-crop.mjs");
    fragment = await chooseThumbnail(file);
    if (fragment === null) throw new Error("이미지 첨부를 취소했습니다");
  }
  const up = await svc.upload(await shrinkImage(file, kind), kind); // { id, url }
  return { ...up, url: up.url + fragment };
}
// 강사가 올린 본인 사진(비공개 원본): 학과장·관리자와 올린 본인만. 사진 내용(data:)으로 받는다.
export async function profileSource(assetId) {
  const { getServices } = await import("../../admin/js/services.mjs");
  const svc = getServices();
  if (!svc.source) throw new Error("다시 로그인해주세요");
  return (await svc.source(assetId)).dataUrl;
}
export async function ai(kind, text) {
  guard();
  const { getServices } = await import("../../admin/js/services.mjs");
  const svc = getServices();
  if (!svc.summarize) throw new Error("다시 로그인해주세요");
  if (text.length > (kind === "feedback" ? 40000 : 12000)) throw new Error("내용이 너무 길어 한 번에 AI로 정리할 수 없습니다. 고르는 자료를 줄여 주세요");
  const res = await svc.summarize(kind, text).catch((err) => {
    // 서버(comsw-tools)를 다시 배포하기 전에는 새 종류(common)를 모른다
    if (/요약 권한이 없습니다/.test(err?.message ?? "")) throw new Error("AI 서버 업데이트 전입니다. 관리자에게 comsw-tools 배포를 요청해주세요");
    throw err;
  });
  const raw = String(res?.text ?? "").trim();
  const out = ["week", "common", "department"].includes(kind) ? trimEnding(raw) : raw;
  if (!out) throw new Error("AI 결과가 비어 있습니다");
  return out;
}

// AI 프롬프트(종류별). 저장한 글이 없으면(null) 서버의 기본 프롬프트를 쓴다. 다음 AI 작업부터 적용, 홈페이지 공개와 상관없음.
export async function savePrompt(kind, value) {
  guard();
  const { error } = await db.from("site_settings").upsert({ key: `ai_prompt_${kind}`, value });
  if (error) throw new Error(error.message);
}

// 강사 작성 저장함(본인만). [저장]은 여기까지 — 검수·공개와 상관없다.
export async function teacherDraft(instructorId, kind, target) {
  const { data, error } = await db.from("v4_teacher_drafts").select("*")
    .eq("instructor_id", instructorId).eq("kind", kind).eq("target", target).maybeSingle();
  if (error) throw new Error(`저장한 내용: ${error.message}`);
  return data;
}
export async function saveTeacherDraft(instructorId, kind, target, payload) {
  guard();
  const { error } = await db.from("v4_teacher_drafts")
    .upsert({ instructor_id: instructorId, kind, target, payload, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}
export async function dropTeacherDraft(instructorId, kind, target) {
  const { error } = await db.from("v4_teacher_drafts").delete()
    .eq("instructor_id", instructorId).eq("kind", kind).eq("target", target);
  if (error) throw new Error(error.message);
}

// 강사 ↔ 쌤톡 계정 연결(2026-12-08, 예전 관리 화면 '계정 연결'을 V4로): instructors.account_uid.
// 연결된 강사만 '내 커리큘럼'·'내 프로필'을 직접 쓴다. 학과장·관리자만 바꿈(staff_all), 한 계정은 한 강사에만(unique). 홈페이지와는 상관없음.
let membersFn = null;
export const useMembers = (fn) => { membersFn = fn; }; // 테스트용
export const teacherMembers = async () => (membersFn ?? (await import("../../admin/js/ssamtalk-members.mjs")).loadTeacherMembers)();
export async function linkAccount(instructorId, uid, from = null) {
  if (readOnly) throw new Error(READ_ONLY);
  const put = async (id, v) => {
    const { error } = await db.from("instructors").update({ account_uid: v }).eq("id", id);
    if (error) throw new Error(error.code === "23505" ? "이미 다른 강사에 연결된 계정입니다" : error.message);
  };
  if (from && from !== instructorId) await put(from, null); // 다른 강사에 연결돼 있던 계정이면 거기서 먼저 뺌
  await put(instructorId, uid);
}

// 학과장 작성 보관함(v4_drafts): 공통 커리큘럼·준비물 등. 저장은 여기까지(공개 안 됨).
export async function upsertDraft(kind, target, payload) {
  if (readOnly) return { error: READ_ONLY };
  const { error } = await db.from("v4_drafts").upsert({ kind, target, payload, updated_at: new Date().toISOString() });
  return { error: error?.message ?? null };
}
export async function dropDraft(kind, target) {
  if (readOnly) return;
  const { error } = await db.from("v4_drafts").delete().eq("kind", kind).eq("target", target);
  if (error) throw new Error(error.message);
}
// 준비물(2026-12-08 사용자 결정): 기본은 '준비물 없음'(미완료로 안 셈). 준비물이 필요한데 아직 없는 기준 과목만
// 학과장 보관함(v4_drafts kind 'prep-needed')에 표시한다. 준비물을 넣으면 표시와 상관없이 '있음'. 홈페이지와는 상관없음.
export const prepNeeded = async () => new Set((await all("v4_drafts", (q) => q.eq("kind", "prep-needed")).catch(() => [])).map((r) => r.target));
export async function setPrepNeeded(base, on) {
  if (readOnly) throw new Error(READ_ONLY);
  if (on) { const { error } = await upsertDraft("prep-needed", base, { on: true }); if (error) throw new Error(error); }
  else await dropDraft("prep-needed", base);
  if (typeof window !== "undefined") window.dispatchEvent(new Event("comsw:changed"));
}
// 공통 4단계 강사 체크 ↔ 담당 과목 연동(2026-12-08 사용자 결정): 넣으면 담당 과목 + 그 과목이 든 학과도 강사 학과에,
// 빼면 담당에서 빼고 그 학과도 뺀다(그 학과에 다른 담당 과목이 남아 있으면 학과는 둔다). 저장은 강사 정보 [저장]과 같음(바로 반영).
export async function setTeaches(instructorId, subjectId, on) {
  const [cat, [p], deps, subs] = await Promise.all([catalog(), all("instructors", (q) => q.eq("id", instructorId)),
    all("instructor_departments", (q) => q.eq("instructor_id", instructorId)),
    all("instructor_subjects", (q) => q.eq("instructor_id", instructorId).order("sort_order", { nullsFirst: false }))]);
  if (!p) throw new Error("강사가 없습니다");
  const alive = new Set(live(cat.subjects).map((x) => x.id));
  const deptsOf = (sid) => cat.links.filter((l) => l.subject_id === sid).map((l) => l.department_id);
  const subjects = subs.map((x) => x.subject_id).filter((sid) => sid !== subjectId && alive.has(sid));
  let departments = deps.map((d) => d.department_id);
  if (on) { subjects.push(subjectId); departments = [...new Set([...departments, ...deptsOf(subjectId)])]; }
  else { const keep = new Set(subjects.flatMap(deptsOf)); departments = departments.filter((d) => !deptsOf(subjectId).includes(d) || keep.has(d)); }
  await call("comsw_v4_save_instructor", { p_id: instructorId, p: {
    name: p.name, career: p.career ?? "", message: p.message ?? "", photo_url: p.photo_url ?? "", gender: p.gender ?? "",
    is_listed: !!p.is_listed, departments, subjects } });
  return { departments: departments.map((id) => cat.departments.find((d) => d.id === id)?.name).filter(Boolean) };
}
// 일반 과목 = 학과·과목에서 만든 과목(+ 예전 자료로 학과에 들어 있는 과목). 방학 특강 과목은 방학 특강 메뉴에만.
export const general = (cat) => live(cat.subjects).filter((s) => !s.is_vacation || cat.links.some((l) => l.subject_id === s.id));
export const roadmap = async () => {
  const [tracks, steps, links] = await Promise.all([all("roadmap_tracks"), all("roadmap_steps"), all("roadmap_step_subjects")]);
  return { tracks, steps, links };
};
// 선수강 과목(과목마다 한 목록, sort_order 순서)
export const prereqs = () => all("subject_prerequisites", (q) => q.order("sort_order"));
