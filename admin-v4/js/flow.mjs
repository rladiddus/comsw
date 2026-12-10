// 하단 진행 네비 + 미완료 알약(2026-12-08 사용자 요청)
// - 진행 네비: 과목(7단계)·강사(5단계)·방학 특강(5단계) 하나를 홈페이지에 다 보이게 하는 단계를 화면 아래에 고정으로 띄운다.
//   단계 상태는 누른 기록이 아니라 실제 데이터로 판단. 저장·반영이 끝나거나 메뉴를 옮기면 다시 확인.
//   단계를 누르면 그 일을 하는 화면으로 가서 그 대상(학과·강사·과목)을 미리 골라 둔다(주소 #/메뉴/값…).
// - 미완료 알약: 왼쪽 아래(끌어서 옮길 수 있음, 자리 기억). 숫자 = 학과장이 지금 할 수 있는 일(확정 대기·다듬기 필요·단계 미완료).
//   강사 제출 대기는 목록에만 회색으로. 누르면 목록, 항목을 누르면 그 대상의 진행 네비.
import * as data from "./data.mjs";
import { h, toast } from "./ui.mjs";
import { baseName } from "./rules.mjs";
import { notApplied, applyTracked } from "./changes.mjs";

const KEY = "comsw_v4_flow";
const PILL = "comsw_v4_flow_pill"; // 알약 자리 {x, y}
const HIDE = "comsw_v4_flow_hidden"; // 목록에서 숨긴 항목 ["kind:id"]
let bar = null;
let dock = null;
let on = false;
let seq = 0;
let chip = "all";
let teacher = null; // 강사 계정이면 그 uid(내 할 일 알약만)

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 기억 못 해도 지금 화면은 그대로 */ } };
// 학과장·관리자가 같이 보는 것(2026-12-08 사용자 요청): 진행 중 목록·숨긴 항목 = 학과장 보관함(v4_drafts kind 'flow', target 'shared').
// 사람마다 따로: 지금 고른 대상·접기(KEY)·알약 자리(PILL). 옵저버는 보관함을 못 읽어 이 브라우저에만 기억.
// ponytail: 통째로 덮어쓰기(마지막 저장이 이김). 동시에 여러 명이 자주 바꾸게 되면 항목별 행으로 나눌 것.
let shared = { list: [], hidden: [] };
let storing = Promise.resolve();
const norm = (x) => ({ list: (Array.isArray(x?.list) ? x.list : []).map((f) => ({ kind: "subject", ...f })), hidden: Array.isArray(x?.hidden) ? x.hidden : [] });
function storeShared() {
  if (data.isReadOnly()) { write(KEY, { ...read(KEY, {}), list: shared.list }); write(HIDE, shared.hidden); return storing; }
  const copy = JSON.parse(JSON.stringify(shared));
  storing = storing.then(() => data.upsertDraft("flow", "shared", copy)).then((r) => { if (r?.error) console.error(r.error); }).catch((e) => console.error(e));
  return storing;
}
async function pullShared() {
  await storing; // 방금 바꾼 것이 저장된 뒤에 읽는다
  if (data.isReadOnly()) { shared = norm({ list: read(KEY, {}).list, hidden: read(HIDE, []) }); return; }
  const row = (await data.all("v4_drafts", (q) => q.eq("kind", "flow").eq("target", "shared")).catch(() => []))[0];
  shared = norm(row?.payload);
  // 예전에 이 브라우저에만 기억한 것을 한 번 합친다
  const old = read(KEY, {}); const oldHide = read(HIDE, []);
  if (old.list?.length || oldHide.length) {
    for (const f of norm(old).list) if (!shared.list.some((g) => keyOf(g) === keyOf(f))) shared.list.push(f);
    shared.hidden = [...new Set([...shared.hidden, ...oldHide])];
    write(KEY, { cur: old.cur ?? null, folded: !!old.folded });
    try { localStorage.removeItem(HIDE); } catch { /* 없음 */ }
    await storeShared();
  }
}
const load = () => { const x = read(KEY, {}); return { list: shared.list.map((f) => ({ ...f })), cur: x.cur ?? null, folded: !!x.folded }; };
const save = (x) => {
  write(KEY, { cur: x.cur, folded: !!x.folded });
  if (JSON.stringify(x.list) !== JSON.stringify(shared.list)) { shared.list = x.list; storeShared(); }
};
async function finishItem(key, name, ask = true) {
  if (ask && !confirm(`'${name}'을(를) 끝낼까요?\n진행 네비에서 닫고 미완료 목록에서도 뺍니다(아래 '끝낸 항목 다시 보기'로 되돌림).`)) return;
  await pullShared();
  shared.hidden = [...new Set([...shared.hidden, key])];
  shared.list = shared.list.filter((f) => keyOf(f) !== key);
  await storeShared();
  refreshFlow();
}
const keyOf = (f) => `${f.kind}:${f.id}`;
const days = (t) => (t ? Math.max(0, Math.floor((Date.now() - new Date(t).getTime()) / 86400000)) : null);
const oldest = (rows) => rows.map((r) => r.updated_at ?? r.created_at).filter(Boolean).sort()[0] ?? null;

// 한 번에 읽는 자료(알약·네비가 같이 씀)
async function bundle() {
  const [cat, rm, isubs, cur, weeks, prep, pre, ins, idepts, drafts, settings, vsteps, prepNeeded] = await Promise.all([
    data.catalog(), data.roadmap(), data.all("instructor_subjects"), data.curricula(), data.weeks(), data.prepItems(), data.prereqs().catch(() => []),
    data.instructors(), data.instructorDepartments(), data.profileDrafts().catch(() => []), data.settings().catch(() => []),
    data.all("v4_vacation_steps").catch(() => []), // 방학 특강 공통은 일반 공통(subject_weeks)과 따로
    data.prepNeeded(), // 준비물이 필요하다고 정한 기준 과목(기본은 없음)
  ]);
  return { cat, rm, isubs, cur, weeks, prep, pre, ins, idepts, drafts, settings, vsteps, prepNeeded, vac: new Set(cat.vacations.map((v) => v.id)) };
}

// 단계에 상태를 붙인다: done | wait(강사 제출 대기) | now(지금 할 첫 단계) | todo. blocked = 앞 단계(need)가 아직
function finish(raw) {
  const blocked = (x) => !!x.need && !raw.find((y) => y.key === x.need)?.done;
  const first = raw.findIndex((x) => !x.done && !x.wait && !blocked(x));
  return raw.map((x, i) => ({ ...x, blocked: !x.done && blocked(x), state: x.done ? "done" : x.wait ? "wait" : i === first ? "now" : "todo" }));
}

function subjectItem(B, s) {
  const { cat, rm, isubs, cur, weeks, prep, pre, vac } = B;
  const depts = cat.links.filter((l) => l.subject_id === s.id).map((l) => l.department_id);
  const link = rm.links.find((l) => l.subject_id === s.id);
  const step = link && rm.steps.find((x) => x.id === link.step_id);
  const general = cur.filter((c) => c.subject_id === s.id && !vac.has(c.set_id));
  const approved = general.filter((c) => c.status === "approved");
  const pending = general.filter((c) => c.status === "pending");
  const assigned = isubs.filter((x) => x.subject_id === s.id).map((x) => x.instructor_id);
  const base = baseName(s.name);
  const members = new Set(cat.subjects.filter((x) => baseName(x.name) === base).map((x) => x.id));
  // A1: 강사의 학과에 이 과목 학과가 없으면 강사는 이 과목 커리큘럼을 낼 수 없다
  const outside = assigned.filter((i) => !B.idepts.some((d) => d.instructor_id === i && depts.includes(d.department_id)));
  const who = pending[0]?.instructor_id ?? approved[0]?.instructor_id ?? assigned.find((i) => !outside.includes(i)) ?? assigned[0];
  const insName = (id) => B.ins.find((p) => p.id === id)?.name ?? "강사";
  const offAssigned = [...new Set(approved.map((c) => c.instructor_id))].filter((i) => !assigned.includes(i));
  const hasPrep = prep.some((i) => members.has(i.subject_id));
  const needPrep = B.prepNeeded.has(base);
  const deptName = (id) => cat.departments.find((d) => d.id === id)?.name ?? "";
  const steps = finish([
    { key: "create", label: "과목 만들기", done: true, go: ["courses", "subjects", s.id] },
    { key: "dept", label: "학과 구성", todo: "학과 구성에 넣기", done: depts.length > 0,
      note: depts.length && !cat.departments.some((d) => depts.includes(d.id) && d.is_active !== false) ? "비공개 학과에만 있음" : depts.map(deptName).join(", "),
      go: ["courses", "depts", ...(depts[0] ? [depts[0]] : [])], hint: depts.length ? null : `학과를 고르고 [과목 추가]에서 '${s.name}'을(를) 체크한 뒤 사이트 적용하세요` },
    { key: "roadmap", label: "로드맵", todo: "로드맵에서 단계 문구 쓰기", done: !!(step && (step.summary ?? "").trim()), note: step ? ((step.summary ?? "").trim() ? "" : "단계 문구 없음") : "",
      need: "dept", go: ["roadmap", depts[0], s.id], hint: `'${s.name}' 단계 카드에 문구를 쓰거나 [AI 요약] 뒤 사이트 적용하세요` },
    { key: "instructor", label: "담당 강사", todo: offAssigned.length && !assigned.length ? "과목 팝업에서 강사 체크하기" : "강사 정보에서 담당 과목 넣기", done: assigned.length > 0,
      // 확정된 커리큘럼은 있는데 담당이 아닌 강사(예전 자료): 과목 팝업 공통 4단계에서 체크하면 담당·학과에 들어감
      note: assigned.length ? `${assigned.length}명` : offAssigned.length ? `${offAssigned.map(insName).join(", ")} 담당 아님` : "",
      go: offAssigned.length && !assigned.length ? ["courses", "subjects", s.id] : ["instructors"],
      hint: offAssigned.length && !assigned.length
        ? `[수정]을 누르고 공통 4단계 왼쪽 강사(${offAssigned.map(insName).join(", ")})를 체크하면 담당 과목·학과에 들어갑니다`
        : `맡을 강사를 누르고 [정보 수정]에서 담당 과목에 '${s.name}'을(를) 넣어 저장하세요` },
    { key: "curriculum", label: "강사 커리큘럼", todo: pending.length ? "제출된 커리큘럼 확정하기" : "강사 제출 기다리기(대신 쓰기 가능)", done: approved.length > 0,
      wait: !approved.length && !pending.length && assigned.length > 0,
      note: approved.length ? `확정 ${new Set(approved.map((c) => c.instructor_id)).size}명` : pending.length ? "확정 대기"
        : depts.length && outside.length === assigned.length && assigned.length ? "강사 학과 연결 필요" : assigned.length ? "강사 제출 대기 · 대신 쓰기 가능" : "",
      need: depts.length ? "instructor" : "dept", go: ["instructors", who, "curriculum", s.id],
      before: () => {
        if (approved.length || pending.length || !who || !outside.includes(who)) return true;
        const dn = depts.map(deptName).join(", ");
        if (!confirm(`'${insName(who)}' 강사의 학과에 이 과목 학과(${dn})가 없어 커리큘럼을 낼 수 없습니다.\n강사 정보에서 학과를 넣으러 갈까요?`)) return true;
        jump(["instructors", who], `[정보 수정]에서 학과에 '${dn}'을(를) 넣어 저장하세요`);
        return false;
      },
      hint: pending.length ? "제출된 커리큘럼을 확인하고 [확정]하세요" : "강사가 제출하면 여기서 확정합니다. 대신 쓰려면 4단계를 쓰고 [학과장에게 제출]하세요" },
    { key: "common", label: "공통 4단계", todo: "과목 팝업에서 공통 4단계 쓰기", done: weeks.some((w) => w.subject_id === s.id && !w.set_id), need: "curriculum", go: ["courses", "subjects", s.id],
      note: pending.length ? `검수 대기 ${new Set(pending.map((c) => c.instructor_id)).size}명` : "",
      hint: "과목 팝업에서 공통 4단계를 확인하고 사이트 적용하세요",
      // A2: 검수 안 된 강사는 공통 4단계 참고 목록에 안 나온다
      before: () => {
        if (!pending.length) return true;
        const n = new Set(pending.map((c) => c.instructor_id)).size;
        if (!confirm(`검수 대기 강사가 ${n}명 있습니다. 확정해야 공통 4단계 참고 목록에 나옵니다.\n먼저 확정하러 갈까요? (취소 = 그대로 공통 4단계로)`)) return true;
        jump(["instructors", pending[0].instructor_id, "curriculum", s.id], "제출된 커리큘럼을 확인하고 [확정]하세요");
        return false;
      } },
    { key: "prep", label: "준비물", todo: "준비물 넣기", done: hasPrep || !needPrep, note: hasPrep ? "" : needPrep ? "필요 · 미입력" : "없음", go: ["prep", base],
      hint: "준비물을 넣고 사이트 적용하세요(필요 없으면 [준비물 없음] 체크)" },
  ]);
  const polish = [];
  const rough = approved.find((c) => !(c.summary ?? "").trim());
  if (rough) polish.push({ label: "홈페이지 요약 비어 있음", todo: "강사 팝업에서 [AI 다듬기]로 문구 만들기", go: ["instructors", rough.instructor_id, "curriculum", s.id], hint: "[수정]에서 [AI 다듬기]로 홈페이지 문구를 만들고 사이트 적용하세요" });
  if (depts.length && !(s.dept_curriculum ?? "").trim()) polish.push({ label: "과정내용 비어 있음", todo: "학과 표에서 과정내용 쓰기·[AI 정리]", go: ["courses", "depts", depts[0]], hint: `학과 표에서 '${s.name}' 과정내용을 쓰거나 [AI 정리] 뒤 사이트 적용하세요` });
  const senders = [...new Set(pending.map((c) => c.instructor_id))];
  const ask = senders.length ? { lead: `${senders.map(insName).join(", ")} 강사가 커리큘럼을 ${senders.some((i) => approved.some((c) => c.instructor_id === i)) ? "다시 " : ""}제출함`,
    go: ["instructors", senders[0], "curriculum", s.id], hint: "제출된 커리큘럼을 확인하고 [확정]하세요" } : null;
  return { kind: "subject", id: s.id, name: s.name, steps, polish, ask, confirm: pending.length > 0, since: oldest(pending),
    optional: { prereq: pre.some((p) => p.subject_id === s.id), offline: !!s.is_offline } };
}

function instructorItem(B, p) {
  const { cat, isubs, cur, idepts, drafts, vac } = B;
  const live = new Set(data.general(cat).map((s) => s.id));
  const subs = isubs.filter((x) => x.instructor_id === p.id && live.has(x.subject_id)).map((x) => x.subject_id);
  const mine = cur.filter((c) => c.instructor_id === p.id && !vac.has(c.set_id));
  const okSubs = subs.filter((sid) => mine.some((c) => c.subject_id === sid && c.status === "approved"));
  const missing = subs.filter((sid) => !okSubs.includes(sid));
  const alive = new Set(cat.subjects.filter((x) => !x.deleted_at).map((x) => x.id));
  const pendingCur = cur.filter((c) => c.instructor_id === p.id && c.status === "pending" && alive.has(c.subject_id));
  const draft = drafts.find((d) => d.instructor_id === p.id && d.status === "pending");
  const waitSubs = missing.filter((sid) => !mine.some((c) => c.subject_id === sid && c.status === "pending"));
  const myDepts = new Set(idepts.filter((d) => d.instructor_id === p.id).map((d) => d.department_id));
  const outside = subs.filter((sid) => !cat.links.some((l) => l.subject_id === sid && myDepts.has(l.department_id))); // A1
  const subName = (sid) => cat.subjects.find((x) => x.id === sid)?.name ?? "";
  const steps = finish([
    { key: "create", label: "강사 등록", done: true, go: ["instructors", p.id] },
    { key: "dept", label: "학과·담당 과목", todo: "강사 정보에서 학과·담당 과목 넣기", done: idepts.some((d) => d.instructor_id === p.id) && subs.length > 0 && !outside.length,
      note: outside.length ? `학과 밖 ${outside.length}과목` : subs.length ? `${subs.length}과목` : "", go: ["instructors", p.id],
      hint: outside.length ? `[정보 수정]에서 '${outside.map(subName).join(", ")}'이(가) 든 학과를 넣고 저장하세요(학과에 없으면 커리큘럼을 낼 수 없음)` : "[정보 수정]에서 학과·담당 과목을 넣고 저장하세요" },
    { key: "listed", label: "홈페이지 노출", todo: "강사 목록에서 홈페이지 노출 켜기", done: !!p.is_listed, go: ["instructors"], hint: `목록에서 '${p.name}' 홈페이지 노출을 켜고 사이트 적용하세요` },
    { key: "photo", label: "프로필 사진", todo: "강사 정보에서 사진 넣기", done: !!p.photo_url && !draft, note: draft ? "확정 대기" : "", go: ["instructors", p.id],
      hint: draft ? "강사가 보낸 프로필을 확인하고 [확정]하세요" : "[정보 수정]에서 사진을 넣고 저장하세요" },
    { key: "curriculum", label: "커리큘럼", todo: "강사 제출 기다리기", done: subs.length > 0 && !missing.length, need: "dept",
      wait: missing.length > 0 && waitSubs.length === missing.length,
      byOther: missing.length > 0 && waitSubs.length < missing.length, // 제출된 과목은 과목 쪽 '확정 대기'로 셈
      note: subs.length ? `확정 ${okSubs.length}/${subs.length}` : "",
      go: ["instructors", p.id, "curriculum", missing.find((sid) => !waitSubs.includes(sid)) ?? missing[0]],
      hint: missing.length > waitSubs.length ? "제출된 커리큘럼을 확인하고 [확정]하세요" : "강사가 제출하면 여기서 확정합니다" },
  ]);
  const ask = draft ? { lead: "프로필을 새로 보냄", go: ["instructors", p.id], hint: "강사가 보낸 프로필을 확인하고 [확정]하세요" } : null;
  return { kind: "instructor", id: p.id, name: p.name, steps, polish: [], ask, confirm: !!draft, since: draft ? oldest([draft]) : null };
}

function vacationItem(B, v) {
  const { cat, cur, vsteps, settings } = B;
  const subs = cat.vacLinks.filter((l) => l.set_id === v.id).map((l) => l.subject_id);
  const rows = cur.filter((c) => c.set_id === v.id && subs.includes(c.subject_id)); // 뺀 과목의 예전 자료는 안 셈
  const approved = rows.filter((c) => c.status === "approved");
  const pending = rows.filter((c) => c.status === "pending");
  // 공통 4단계: 확정했거나, 확정 강사가 한 명이면 완료(방학 특강은 공통이 없으면 그 강사 커리큘럼이 그대로 공개됨, 2026-12-10)
  const teachers = (sid) => new Set(approved.filter((c) => c.subject_id === sid).map((c) => c.instructor_id)).size;
  const noCommon = subs.filter((sid) => !vsteps.some((w) => w.subject_id === sid && w.set_id === v.id) && teachers(sid) !== 1);
  const shown = settings.find((s) => s.key === "vacation_set_id")?.value;
  const steps = finish([
    { key: "create", label: "특강 만들기", done: true, go: ["vacation", v.id] },
    { key: "subjects", label: "과목 넣기", todo: "특강에 과목 넣기", done: subs.length > 0, note: subs.length ? `${subs.length}과목` : "", go: ["vacation", v.id],
      hint: "아래 왼쪽에서 특강 과목을 넣고 사이트 적용하세요(적용해야 공통 4단계를 쓸 수 있음)" },
    { key: "curriculum", label: "강사 커리큘럼", todo: pending.length ? "제출된 커리큘럼 확정하기" : "강사 제출 기다리기", done: approved.length > 0, wait: !approved.length && !pending.length, need: "subjects",
      note: approved.length ? `확정 ${approved.length}건` : pending.length ? "확정 대기" : "강사 제출 대기",
      go: ["instructors", ...(pending[0] ? [pending[0].instructor_id, "curriculum", pending[0].subject_id, v.id] : [])],
      hint: pending.length ? "제출된 방학 특강 커리큘럼을 확인하고 [확정]하세요" : "강사가 방학 특강 커리큘럼을 내면 강사 팝업 커리큘럼 탭에서 확정합니다" },
    { key: "common", label: "공통 4단계", todo: "특강에서 공통 4단계 쓰기", done: subs.length > 0 && !noCommon.length, need: "curriculum",
      note: subs.length ? `${subs.length - noCommon.length}/${subs.length}` : "", go: ["vacation", v.id, noCommon[0]],
      hint: "오른쪽에서 이 특강의 공통 커리큘럼을 쓰고 사이트 적용하세요",
      before: async () => {
        const id = `vacation:${v.id}`;
        if (!notApplied(id)) return true;
        if (!confirm("이 특강에서 바꾼 과목 구성이 아직 사이트에 적용되지 않아, 새로 넣은 과목은 공통 4단계를 쓸 수 없습니다.\n지금 사이트 적용할까요?")) return true;
        try { await applyTracked(id); toast("사이트에 적용했습니다. 이제 공통 4단계를 쓸 수 있습니다", 4000); } catch (e) { toast(e.message, 5000); return false; }
        return true;
      } },
    { key: "show", label: "홈페이지 공개", todo: "특강 홈페이지 노출 켜기", done: shown === v.id, note: shown && shown !== v.id ? "다른 특강 공개 중" : "", go: ["vacation", v.id],
      hint: "특강 설정에서 '홈페이지 노출'을 켜고 사이트 적용하세요(공개는 한 번에 하나)" },
  ]);
  const vs = [...new Set(pending.map((c) => c.instructor_id))];
  const ask = vs.length ? { lead: `${vs.map((i) => B.ins.find((p) => p.id === i)?.name ?? "강사").join(", ")} 강사가 방학 특강 커리큘럼을 제출함`,
    go: ["instructors", vs[0], "curriculum", pending[0].subject_id, v.id], hint: "제출된 방학 특강 커리큘럼을 확인하고 [확정]하세요" } : null;
  return { kind: "vacation", id: v.id, name: v.name, steps, polish: [], ask, confirm: pending.length > 0, since: oldest(pending), shown: shown === v.id };
}

// 대상 하나의 상태(없으면 null)
export async function flowStatus(id, kind = "subject", B = null) {
  B ??= await bundle();
  if (kind === "instructor") { const p = B.ins.find((x) => x.id === id); return p ? instructorItem(B, p) : null; }
  if (kind === "vacation") { const v = B.cat.vacations.find((x) => x.id === id); return v ? vacationItem(B, v) : null; }
  const s = B.cat.subjects.find((x) => x.id === id && !x.deleted_at);
  return s ? subjectItem(B, s) : null;
}

// 분류: confirm(확정 대기) · polish(다듬기 필요) · steps(단계 미완료, 지금 할 수 있는 단계가 있음) · wait(강사 제출 대기). counted = 알약 숫자에 셈
// 학과장이 지금 할 수 있는 단계(방학 특강 공개는 한 번에 하나라 안 셈, 과목 쪽에서 세는 확정은 안 셈)
const actionable = (it) => (x) => !x.done && !x.wait && !x.blocked && !x.byOther && !(it.kind === "vacation" && x.key === "show");
const CIRC = "①②③④⑤⑥⑦";
// 지금 할 일 한 문장(가장 급한 것: 확정 대기 → 다듬기 → 단계) + 바로 가기. 목록 항목과 네비 맨 앞에 같이 쓴다
export function todoOf(it) {
  const d = days(it.since);
  const when = d == null ? "" : d === 0 ? "(오늘)" : `(${d}일 전)`;
  const all = [
    ...(it.ask ? [{ text: `${it.ask.lead}${when} → 확인하고 [확정]`, run: () => jump(it.ask.go, it.ask.hint) }] : []),
    ...it.polish.map((x) => ({ text: `${x.label} → ${x.todo}`, run: () => jump(x.go, x.hint) })),
    ...it.steps.filter((x) => actionable(it)(x) && !(it.ask && x.key === "curriculum")).map((x) => ({ text: `${CIRC[it.steps.indexOf(x)]} ${x.label}${x.note ? ` (${x.note})` : ""} → ${x.todo}`, run: () => go(x, it.steps) })),
  ];
  if (it.excluded) return { text: "공개 학과에 없는 과목(제외됨) → 다시 챙기려면 눌러서 진행", run: null, more: 0 };
  if (!all.length) {
    const w = it.steps.find((x) => x.state === "wait");
    if (w) return { text: `${CIRC[it.steps.indexOf(w)]} ${w.label} → 강사 제출 기다리는 중${it.kind === "subject" ? "(대신 쓰기 가능)" : ""}`, run: () => go(w, it.steps), more: 0 };
    return { text: "모두 끝났습니다", run: null, more: 0, done: true };
  }
  return { ...all[0], more: all.length - 1 };
}

function classify(it) {
  if (it.excluded) return { ...it, cats: ["excluded"], counted: false };
  const cats = [];
  if (it.confirm) cats.push("confirm");
  if (it.polish.length) cats.push("polish");
  // 방학 특강 공개는 한 번에 하나라, 공개만 남은 특강은 세지 않음
  if (it.steps.some(actionable(it))) cats.push("steps");
  if (it.steps.some((x) => x.state === "wait")) cats.push("wait");
  return { ...it, cats, counted: cats.some((c) => c !== "wait") };
}

// 알약 목록에 올릴 것 전부. 숨긴 강사(홈페이지 숨김)는 확정할 게 있을 때만, 방학 특강은 공개 중이거나 아직 만드는 중(②~④ 미완료)일 때만.
export async function pendingItems(B = null) {
  B ??= await bundle();
  // 제외된 과목(2026-12-08 사용자 결정): 공개 학과에 없는 과목(학과에 없음·비공개 학과에만 있음). 진행 중 목록에 있으면 신규 과목으로 보고 계속 셈
  const active = new Set(B.cat.departments.filter((d) => d.is_active !== false).map((d) => d.id));
  const tracked = new Set(shared.list.map(keyOf));
  const subjects = data.general(B.cat).filter((s) => !s.is_vacation).map((s) => ({ ...subjectItem(B, s),
    excluded: !tracked.has(`subject:${s.id}`) && !B.cat.links.some((l) => l.subject_id === s.id && active.has(l.department_id)) }));
  const people = B.ins.map((p) => instructorItem(B, p)).filter((it) => B.ins.find((p) => p.id === it.id).is_listed || it.confirm);
  const vacs = B.cat.vacations.map((v) => vacationItem(B, v)).filter((it) => it.shown || it.steps.slice(1, 4).some((x) => !x.done));
  const hidden = new Set(shared.hidden);
  return [...subjects, ...people, ...vacs].map(classify).filter((it) => it.cats.length && !hidden.has(keyOf(it)));
}

// 진행 중 목록 바꾸기: 다른 관리자가 바꾼 것을 덮지 않게 최신 공유 상태를 읽고 바꾼다
async function changeList(fn) {
  await pullShared();
  const x = load();
  fn(x);
  save(x);
  await storing;
  refreshFlow();
}
export function startFlow(id, name = "", kind = "subject") {
  return changeList((x) => {
    if (!x.list.some((f) => f.id === id && f.kind === kind)) x.list.push({ kind, id, name });
    shared.hidden = shared.hidden.filter((k) => k !== keyOf({ kind, id })); // 끝낸 것을 다시 시작하면 미완료로 되살림
    x.cur = keyOf({ kind, id }); x.folded = false;
  });
}

function jump(where, hint) {
  const hash = `#/${where.filter((v) => v != null && v !== "").map(encodeURIComponent).join("/")}`;
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent("hashchange"));
  else location.hash = hash;
  if (hint) setTimeout(() => toast(hint, 7000), 700);
}

async function go(stepItem, steps) {
  if (!stepItem.done && stepItem.before && !(await stepItem.before())) return; // 이 단계 전에 막히는 것(A1·A2·A3)을 네비에서 먼저 해결
  const need = stepItem.need && steps.find((x) => x.key === stepItem.need);
  // 앞 단계가 있어야 하는 단계(로드맵 ← 학과 구성 등): 그 앞 단계로 안내. 커리큘럼은 강사를 모르면 담당 강사 단계로
  if (stepItem.key === "curriculum" && stepItem.go[0] === "instructors" && stepItem.go.length > 1 && !stepItem.go[1]) return go(steps.find((x) => x.key === "instructor"), steps);
  const target = need && !need.done ? need : stepItem;
  if (target !== stepItem) toast(`먼저 '${target.label}'을(를) 해주세요`, 4000);
  const hash = `#/${target.go.filter((v) => v != null && v !== "").map(encodeURIComponent).join("/")}`;
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent("hashchange"));
  else location.hash = hash;
  if (target.hint && !target.done) setTimeout(() => toast(target.hint, 7000), 700);
}

const KIND = { subject: "과목", instructor: "강사", vacation: "방학 특강" };
const CHIPS = [["all", "전체"], ["confirm", "확정 대기"], ["polish", "다듬기 필요"], ["steps", "단계 미완료"], ["wait", "강사 제출 대기"], ["excluded", "제외된 과목"]];
const progress = (it) => `진행 ${it.steps.filter((s) => s.done).length}/${it.steps.length}`;

export const LATE_DAYS = 7; // 확정 대기를 이만큼 두면 빨갛게
const isLate = (it) => it.confirm && (days(it.since) ?? 0) >= LATE_DAYS;

// 알약 + 목록(학과장: 미완료, 강사: 내 할 일). fill(list, close)가 목록 내용을 그린다
function drawDock({ text, clear, late, title, fill }) {
  if (!dock) {
    dock = h("div", { class: "flow-dock" });
    document.body.append(dock);
    const at = read(PILL, null);
    if (at && Number.isFinite(at.x) && Number.isFinite(at.y)) place(at.x, at.y);
  }
  const pop = dock.querySelector(".flow-pop");
  const wasOpen = !!pop && !pop.hidden;
  const pill = h("button", { type: "button", class: `flow-pill${clear ? " clear" : ""}${late ? " late" : ""}`, "aria-expanded": String(wasOpen),
    title: late ? `확정 대기를 ${LATE_DAYS}일 넘게 둔 항목이 있습니다 · 끌어서 옮길 수 있습니다` : "끌어서 옮길 수 있습니다" }, text);
  const list = h("div", { class: "flow-pop", hidden: !wasOpen, role: "dialog", "aria-label": title });
  const close = () => { list.hidden = true; pill.setAttribute("aria-expanded", "false"); };
  fill(list, close);
  // 끌기: 조금이라도 움직이면 끌기, 아니면 누르기(목록 열고 닫기)
  pill.onpointerdown = (e) => {
    const r = dock.getBoundingClientRect();
    const dx = e.clientX - r.left; const dy = e.clientY - r.top;
    let moved = false;
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return;
      moved = true; place(ev.clientX - dx, ev.clientY - dy);
    };
    const up = () => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      if (moved) { const q = dock.getBoundingClientRect(); write(PILL, { x: q.left, y: q.top }); pill.dataset.dragged = "1"; }
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  };
  pill.onclick = () => {
    if (pill.dataset.dragged) { delete pill.dataset.dragged; return; }
    list.hidden = !list.hidden; pill.setAttribute("aria-expanded", String(!list.hidden));
    const r = dock.getBoundingClientRect();
    list.classList.toggle("down", r.top < window.innerHeight / 2);
    list.classList.toggle("left", r.left + 390 > window.innerWidth); // 오른쪽에 두면 왼쪽으로 펼침
  };
  dock.replaceChildren(list, pill);
}

// 학과장: 미완료 알약
function headDock(items) {
  const counted = items.filter((it) => it.counted).length;
  const drawList = (list, close) => {
    const shown = items.filter((it) => (chip === "all" ? !it.excluded : it.cats.includes(chip))); // 제외된 과목은 그 칩에서만
    const n = (c) => items.filter((it) => (c === "all" ? it.counted : it.cats.includes(c))).length;
    const hiddenN = shared.hidden.length;
    list.replaceChildren(
      h("div", { class: "flow-chips" }, CHIPS.map(([c, label]) => h("button", { type: "button", class: `flow-chip${c === "wait" || c === "excluded" ? " gray" : ""}`, "aria-pressed": String(chip === c),
        onclick: () => { chip = c; drawList(list, close); } }, `${label} ${n(c)}`))),
      shown.length ? h("ul", { class: "flow-items" }, shown.map((it) => h("li", { class: [it.counted ? "" : "gray", isLate(it) ? "late" : ""].join(" ").trim() },
        h("button", { type: "button", class: "flow-item", onclick: async () => { close(); const td = todoOf(it); await startFlow(it.id, it.name, it.kind); td.run?.(); } },
          h("span", { class: "flow-kind" }, KIND[it.kind]), h("b", null, it.name),
          h("span", { class: "flow-todo-text" }, todoOf(it).text, todoOf(it).more ? h("span", { class: "muted" }, ` · 외 ${todoOf(it).more}건`) : null),
          h("small", null, progress(it))),
        it.excluded ? null : h("button", { type: "button", class: "flow-x", title: "끝내기: 미완료에서 뺌(학과장·관리자 공유)", "aria-label": `${it.name} 끝내기`,
          onclick: () => finishItem(keyOf(it), it.name) }, "끝내기"))))
        : h("p", { class: "muted" }, "해당하는 항목이 없습니다."),
      ...(hiddenN ? [h("button", { type: "button", class: "flow-unhide", onclick: () => { shared.hidden = []; storeShared(); refreshFlow(); } }, `끝낸 항목 ${hiddenN}개 다시 보기`)] : []));
  };
  drawDock({ text: counted ? `미완료 ${counted}` : "미완료 없음", clear: !counted, late: items.some(isLate), title: "미완료 목록", fill: drawList });
}

// 강사: 내 할 일(커리큘럼을 안 낸 담당 과목, 프로필 사진). 제출하고 확정을 기다리는 것은 회색으로(숫자에 안 셈)
export async function teacherItems(uid) {
  const me = await data.myInstructor(uid);
  if (!me) return [];
  const [cat, myDepts, mySubs, rows, drafts] = await Promise.all([
    data.catalog(), data.all("instructor_departments", (q) => q.eq("instructor_id", me.id)), data.instructorSubjects(me.id),
    data.curricula((q) => q.eq("instructor_id", me.id)), data.all("instructor_profile_drafts", (q) => q.eq("instructor_id", me.id)).catch(() => []),
  ]);
  const vac = new Set(cat.vacations.map((v) => v.id));
  const live = new Map(data.general(cat).filter((s) => !s.is_vacation).map((s) => [s.id, s]));
  const deptIds = new Set(myDepts.map((d) => d.department_id));
  const out = [];
  for (const { subject_id: sid } of mySubs) {
    const s = live.get(sid);
    if (!s) continue;
    const mine = rows.filter((c) => c.subject_id === sid && !vac.has(c.set_id));
    if (mine.some((c) => c.status === "approved")) continue;
    const sent = mine.some((c) => c.status === "pending");
    const dept = cat.links.find((l) => l.subject_id === sid && deptIds.has(l.department_id))?.department_id;
    out.push({ name: s.name, note: sent ? "제출함 · 학과장 확정 대기" : "1~4단계를 써서 학과장에게 제출해 주세요", counted: !sent, go: ["mine", dept, sid] });
  }
  const draft = drafts.find((d) => d.status === "pending");
  if (draft) out.push({ name: "내 프로필", note: "제출함 · 학과장 확정 대기", counted: false, go: ["profile"] });
  else if (!me.photo_url) out.push({ name: "내 프로필", note: "프로필 사진을 넣고 제출해 주세요", counted: true, go: ["profile"] });
  return out;
}
function teacherDock(items) {
  const counted = items.filter((it) => it.counted).length;
  drawDock({ text: counted ? `내 할 일 ${counted}` : "할 일 없음", clear: !counted, late: false, title: "내 할 일",
    fill: (list, close) => list.replaceChildren(items.length
      ? h("ul", { class: "flow-items" }, items.map((it) => h("li", { class: it.counted ? "" : "gray" },
        h("button", { type: "button", class: "flow-item", onclick: () => { close(); location.hash = `#/${it.go.filter(Boolean).map(encodeURIComponent).join("/")}`; } },
          h("b", { style: "grid-column:1/-1" }, it.name), h("small", null, it.note)))))
      : h("p", { class: "muted" }, "지금 할 일이 없습니다. 담당 과목 커리큘럼이 모두 확정되었습니다.")) });
}

function place(x, y) {
  const w = window.innerWidth || 1200; const hgt = window.innerHeight || 800;
  dock.style.left = `${Math.min(Math.max(0, x), w - 120)}px`;
  dock.style.top = `${Math.min(Math.max(0, y), hgt - 40)}px`;
  dock.style.bottom = "auto";
}

function drawNav(x, st) {
  if (!bar) { bar = h("div", { class: "flow-nav", role: "navigation", "aria-label": "진행 네비" }); document.body.append(bar); }
  const curKey = keyOf(st);
  const done = st.steps.filter((s) => s.done).length;
  const fold = (v) => { const y = load(); y.folded = v; save(y); refreshFlow(); };
  bar.hidden = false;
  const td = todoOf(st);
  // 할 일이 다 끝나면 네비 대신 끝남 알림(접어 둬도). [확인] = 진행 목록·미완료에서 뺌(묻지 않음)
  bar.classList.toggle("flow-finished", !!td.done);
  if (td.done) {
    bar.classList.remove("folded");
    document.body.classList.add("flow-on");
    bar.replaceChildren(h("div", { class: "flow-done" }, h("span", null, `${KIND[st.kind]} · ${st.name}의 할 일이 모두 끝났습니다.`),
      h("button", { type: "button", class: "btn primary", onclick: () => finishItem(curKey, st.name, false) }, "확인")));
    return;
  }
  bar.classList.toggle("folded", !!x.folded);
  document.body.classList.toggle("flow-on", !x.folded);
  if (x.folded) {
    bar.replaceChildren(h("button", { type: "button", class: "flow-open", onclick: () => fold(false) }, `진행: ${st.name} ${done}/${st.steps.length} ▲`));
    return;
  }
  const pick = x.list.length > 1
    ? h("select", { "aria-label": "진행 중인 대상", onchange: (e) => { const y = load(); y.cur = e.target.value; save(y); refreshFlow(); } },
      x.list.map((f) => h("option", { value: keyOf(f), selected: keyOf(f) === curKey }, `${KIND[f.kind]} · ${f.name || ""}`)))
    : h("b", { class: "flow-name" }, st.name);
  const mark = { done: "✓", now: "", wait: "…", todo: "" };
  const items = st.steps.map((s, i) => h("li", { class: `flow-step ${s.state}` },
    i ? h("span", { class: "flow-line", "aria-hidden": "true" }) : null,
    h("button", { type: "button", title: [s.label, s.note, s.state === "wait" ? "강사 제출 대기" : ""].filter(Boolean).join(" · "), onclick: () => go(s, st.steps) },
      h("span", { class: "flow-num" }, mark[s.state] || String(i + 1)), h("span", { class: "flow-label" }, s.label),
      s.note ? h("small", { class: "flow-note" }, s.note) : null)));
  bar.replaceChildren(
    h("div", { class: "flow-now" }, h("b", null, "지금 할 일 "), h("span", null, td.text), td.more ? h("span", { class: "muted" }, ` · 외 ${td.more}건`) : null,
      td.run ? h("button", { type: "button", class: "btn small", onclick: () => td.run() }, "바로 가기") : null),
    h("div", { class: "flow-head" }, h("span", { class: "flow-kicker" }, `${KIND[st.kind]} 진행`), pick, h("span", { class: "muted" }, done === st.steps.length ? "모두 끝났습니다" : `${done}/${st.steps.length}`)),
    h("ol", { class: "flow-steps" }, items),
    h("div", { class: "flow-tail" },
      ...st.polish.map((x) => h("button", { type: "button", class: "btn small flow-polish", title: x.hint, onclick: () => go(x, []) }, `다듬기: ${x.label}`)),
      st.optional ? h("small", { class: "muted", title: "선택 항목(과목 팝업에서 정함)" }, `선수강 ${st.optional.prereq ? "✓" : "–"} · 대면 ${st.optional.offline ? "✓" : "–"}`) : null,
      h("button", { type: "button", class: "btn small", onclick: () => fold(true) }, "접기"),
      h("button", { type: "button", class: "btn small", onclick: () => finishItem(curKey, st.name) }, "끝내기")));
}

export async function refreshFlow() {
  if (!on) return;
  const n = ++seq;
  if (teacher) {
    let items = [];
    try { items = await teacherItems(teacher); } catch (e) { console.error(e); return; }
    if (n === seq && on) teacherDock(items);
    return;
  }
  let B = null;
  try { [B] = await Promise.all([bundle(), pullShared()]); } catch (e) { console.error(e); return; }
  if (n !== seq) return;
  let items = [];
  try { items = await pendingItems(B); } catch (e) { console.error(e); }
  if (n !== seq || !on) return;
  headDock(items);
  const x = load();
  if (!x.list.length) { if (bar) bar.hidden = true; document.body.classList.remove("flow-on"); return; }
  const curF = x.list.find((f) => keyOf(f) === x.cur) ?? x.list[0];
  const st = await flowStatus(curF.id, curF.kind, B);
  if (n !== seq || !on) return;
  if (!st) { // 지운 대상이면 목록에서 뺀다
    x.list = x.list.filter((f) => f !== curF); x.cur = x.list[0] ? keyOf(x.list[0]) : null; save(x);
    return refreshFlow();
  }
  x.list = x.list.map((f) => (f === curF ? { ...f, name: st.name } : f)); x.cur = keyOf(curF); save(x);
  drawNav(x, st);
}

// 관리 화면을 열면 켠다(학과장·관리자·옵저버 = 미완료 알약·진행 네비, 강사 = 내 할 일 알약). 메뉴를 옮기거나 저장·반영이 끝나면 다시 확인.
const onHash = () => setTimeout(refreshFlow, 600);
const onChanged = () => setTimeout(refreshFlow, 300);
export function initFlow({ teacherUid = null } = {}) {
  if (on) return;
  on = true;
  teacher = teacherUid;
  window.addEventListener("hashchange", onHash);
  window.addEventListener("comsw:changed", onChanged);
  refreshFlow();
}
export function stopFlow() {
  on = false; seq++; teacher = null;
  window.removeEventListener("hashchange", onHash);
  window.removeEventListener("comsw:changed", onChanged);
  bar?.remove(); bar = null; dock?.remove(); dock = null;
  shared = { list: [], hidden: [] }; // 로그아웃하면 공유 상태도 비움(다음 로그인 때 다시 읽음)
  document.body?.classList.remove("flow-on");
}
