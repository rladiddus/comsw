// 하단 진행 네비(2026-12-08 사용자 요청): 새 과목 하나를 홈페이지에 다 보이게 하는 일곱 단계를 화면 아래에 띄운다.
// - 단계 상태는 누른 기록이 아니라 실제 데이터로 판단(다른 경로로 해도, 되돌려도 맞게). 저장·반영이 끝나거나 메뉴를 옮기면 다시 확인.
// - 단계를 누르면 그 일을 하는 화면으로 가서 그 과목(학과·강사)을 미리 골라 둔다(주소 #/메뉴/값…).
// - 진행 중인 과목은 이 브라우저에 기억(여러 개면 왼쪽에서 고름). 과목을 만들면 자동으로 뜨고, 과목 팝업 [진행 네비]로도 띄운다.
import * as data from "./data.mjs";
import { h, toast } from "./ui.mjs";
import { baseName } from "./rules.mjs";

const KEY = "comsw_v4_flow";
let bar = null;
let on = false;
let seq = 0;

const load = () => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? "null"); return x && Array.isArray(x.list) ? x : { list: [], cur: null, folded: false }; } catch { return { list: [], cur: null, folded: false }; } };
const save = (x) => { try { localStorage.setItem(KEY, JSON.stringify(x)); } catch { /* 기억 못 해도 지금 화면은 그대로 */ } };

// 한 과목의 단계 상태. 반환: { name, steps: [{ key, label, state: done|now|wait|todo, note, go }], optional }
export async function flowStatus(subjectId) {
  const [cat, rm, isubs, cur, weeks, prep, pre] = await Promise.all([
    data.catalog(), data.roadmap(), data.all("instructor_subjects", (q) => q.eq("subject_id", subjectId)),
    data.curricula((q) => q.eq("subject_id", subjectId)), data.weeks([subjectId]), data.prepItems(), data.prereqs().catch(() => []),
  ]);
  const s = cat.subjects.find((x) => x.id === subjectId && !x.deleted_at);
  if (!s) return null;
  const vac = new Set(cat.vacations.map((v) => v.id));
  const depts = cat.links.filter((l) => l.subject_id === subjectId).map((l) => l.department_id);
  const link = rm.links.find((l) => l.subject_id === subjectId);
  const step = link && rm.steps.find((x) => x.id === link.step_id);
  const general = cur.filter((c) => !vac.has(c.set_id));
  const approved = general.filter((c) => c.status === "approved");
  const pending = general.filter((c) => c.status === "pending");
  const assigned = isubs.map((x) => x.instructor_id);
  const base = baseName(s.name);
  const members = new Set(cat.subjects.filter((x) => baseName(x.name) === base).map((x) => x.id));
  const who = pending[0]?.instructor_id ?? approved[0]?.instructor_id ?? assigned[0];
  const deptName = (id) => cat.departments.find((d) => d.id === id)?.name ?? "";
  const raw = [
    { key: "create", label: "과목 만들기", done: true, go: ["courses", "subjects", s.id] },
    { key: "dept", label: "학과 구성", done: depts.length > 0, note: depts.map(deptName).join(", "),
      go: ["courses", "depts", ...(depts[0] ? [depts[0]] : [])], hint: depts.length ? null : `학과를 고르고 [과목 추가]에서 '${s.name}'을(를) 체크한 뒤 사이트 적용하세요` },
    { key: "roadmap", label: "로드맵", done: !!(step && (step.summary ?? "").trim()), note: step ? ((step.summary ?? "").trim() ? "" : "단계 문구 없음") : "",
      need: "dept", go: ["roadmap", depts[0], s.id], hint: `'${s.name}' 단계 카드에 문구를 쓰거나 [AI 요약] 뒤 사이트 적용하세요` },
    { key: "instructor", label: "담당 강사", done: assigned.length > 0, note: assigned.length ? `${assigned.length}명` : "",
      go: ["instructors"], hint: `맡을 강사를 누르고 [정보 수정]에서 담당 과목에 '${s.name}'을(를) 넣어 저장하세요` },
    { key: "curriculum", label: "강사 커리큘럼", done: approved.length > 0,
      wait: !approved.length && !pending.length && assigned.length > 0,
      note: approved.length ? `확정 ${new Set(approved.map((c) => c.instructor_id)).size}명` : pending.length ? "확정 대기" : assigned.length ? "강사 제출 대기 · 대신 쓰기 가능" : "",
      need: "instructor", go: ["instructors", who, "curriculum", s.id],
      hint: pending.length ? "제출된 커리큘럼을 확인하고 [확정]하세요" : "강사가 제출하면 여기서 확정합니다. 대신 쓰려면 4단계를 쓰고 [학과장에게 제출]하세요" },
    { key: "common", label: "공통 4단계", done: weeks.some((w) => !w.set_id), need: "curriculum", go: ["courses", "subjects", s.id] },
    { key: "prep", label: "준비물", done: prep.some((i) => members.has(i.subject_id)), go: ["prep", base] },
  ];
  const first = raw.findIndex((x) => !x.done);
  const steps = raw.map((x, i) => ({ ...x, state: x.done ? "done" : x.wait ? "wait" : i === first ? "now" : "todo" }));
  return { name: s.name, steps, optional: { prereq: pre.some((p) => p.subject_id === subjectId), offline: !!s.is_offline } };
}

export function startFlow(subjectId, name = "") {
  const x = load();
  if (!x.list.some((f) => f.id === subjectId)) x.list.push({ id: subjectId, name });
  x.cur = subjectId; x.folded = false;
  save(x);
  refreshFlow();
}

function go(stepItem, steps) {
  const need = stepItem.need && steps.find((x) => x.key === stepItem.need);
  // 앞 단계가 있어야 하는 단계(로드맵 ← 학과 구성 등): 그 앞 단계로 안내
  const target = need && !need.done && stepItem.key !== "curriculum" ? need : stepItem;
  if (stepItem.key === "curriculum" && !stepItem.go[1]) return go(steps.find((x) => x.key === "instructor"), steps);
  if (target !== stepItem) toast(`먼저 '${target.label}'을(를) 해주세요`, 4000);
  const hash = `#/${target.go.filter((v) => v != null && v !== "").map(encodeURIComponent).join("/")}`;
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent("hashchange"));
  else location.hash = hash;
  if (target.hint && !target.done) setTimeout(() => toast(target.hint, 7000), 700);
}

export async function refreshFlow() {
  if (!on) return;
  const n = ++seq;
  const x = load();
  if (!bar) { bar = h("div", { class: "flow-nav", role: "navigation", "aria-label": "새 과목 진행" }); document.body.append(bar); }
  if (!x.list.length) { bar.hidden = true; return; }
  const curId = x.list.some((f) => f.id === x.cur) ? x.cur : x.list[0].id;
  let st = null;
  try { st = await flowStatus(curId); } catch (e) { console.error(e); }
  if (n !== seq) return;
  if (!st) { // 지운 과목이면 목록에서 뺀다
    x.list = x.list.filter((f) => f.id !== curId); x.cur = x.list[0]?.id ?? null; save(x);
    return x.list.length ? refreshFlow() : (bar.hidden = true);
  }
  x.list = x.list.map((f) => (f.id === curId ? { ...f, name: st.name } : f)); x.cur = curId; save(x);
  const done = st.steps.filter((s) => s.done).length;
  const end = () => { const y = load(); y.list = y.list.filter((f) => f.id !== curId); y.cur = y.list[0]?.id ?? null; save(y); refreshFlow(); };
  const fold = (v) => { const y = load(); y.folded = v; save(y); refreshFlow(); };
  bar.hidden = false;
  bar.classList.toggle("folded", !!x.folded);
  if (x.folded) {
    bar.replaceChildren(h("button", { type: "button", class: "flow-open", onclick: () => fold(false) }, `진행: ${st.name} ${done}/${st.steps.length} ▲`));
    return;
  }
  const pickSubject = x.list.length > 1
    ? h("select", { "aria-label": "진행 중인 과목", onchange: (e) => { const y = load(); y.cur = e.target.value; save(y); refreshFlow(); } },
      x.list.map((f) => h("option", { value: f.id, selected: f.id === curId }, f.name || "과목")))
    : h("b", { class: "flow-name" }, st.name);
  const mark = { done: "✓", now: "", wait: "…", todo: "" };
  const items = st.steps.map((s, i) => h("li", { class: `flow-step ${s.state}` },
    i ? h("span", { class: "flow-line", "aria-hidden": "true" }) : null,
    h("button", { type: "button", title: [s.label, s.note, s.state === "wait" ? "강사 제출 대기" : ""].filter(Boolean).join(" · "), onclick: () => go(s, st.steps) },
      h("span", { class: "flow-num" }, mark[s.state] || String(i + 1)), h("span", { class: "flow-label" }, s.label),
      s.note ? h("small", { class: "flow-note" }, s.note) : null)));
  bar.replaceChildren(
    h("div", { class: "flow-head" }, h("span", { class: "flow-kicker" }, "새 과목 진행"), pickSubject, h("span", { class: "muted" }, done === st.steps.length ? "모두 끝났습니다" : `${done}/${st.steps.length}`)),
    h("ol", { class: "flow-steps" }, items),
    h("div", { class: "flow-tail" },
      h("small", { class: "muted", title: "선택 항목(과목 팝업에서 정함)" }, `선수강 ${st.optional.prereq ? "✓" : "–"} · 대면 ${st.optional.offline ? "✓" : "–"}`),
      h("button", { type: "button", class: "btn small", onclick: () => fold(true) }, "접기"),
      h("button", { type: "button", class: "btn small", onclick: () => { if (done === st.steps.length || confirm(`'${st.name}' 진행 네비를 닫을까요? 과목 팝업의 [진행 네비]로 다시 띄울 수 있습니다.`)) end(); } }, "끝내기")));
}

// 관리 화면을 열면 켠다(학과장·관리자·옵저버). 메뉴를 옮기거나 홈페이지 반영이 끝나면 다시 확인.
export function initFlow() {
  if (on) return;
  on = true;
  window.addEventListener("hashchange", () => setTimeout(refreshFlow, 600));
  window.addEventListener("comsw:changed", () => setTimeout(refreshFlow, 300));
  refreshFlow();
}
export function stopFlow() { on = false; bar?.remove(); bar = null; }
