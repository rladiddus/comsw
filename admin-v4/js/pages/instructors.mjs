// 강사: 목록(홈페이지 노출 스위치·이번 제출) → 강사를 누르면 팝업(프로필 / 커리큘럼: 왼쪽 과목, 오른쪽 내용). 이번 제출만 보고, AI는 버튼으로만, [확정] = 그 한 건만 공개.
import * as data from "../data.mjs";
import { startFlow } from "../flow.mjs";
import { h, head, box, table, tabs, pill, media, dl, fill, empty, note, fail, busy, publishBanner, modal, toggleSwitch, pickImage, filterBar, hasText, sourcePhoto, siteSpot } from "../ui.mjs";
import { curriculumUnits, stepState } from "../rules.mjs";
import { subjectPicker } from "../subject-picker.mjs";
import { track, isTracked, unsaved, untrack, check, canSwitch } from "../changes.mjs";

let keep = { id: null, tab: "profile", unit: null, edit: null };
const work = new Map(); // 과목 단위(unit.key)마다 고치는 중인 { summary: {줄 id: 문구}, media: {줄 id: 이미지} }
let redrawPop = null;
let shownPop = null; // 떠 있는 강사 팝업. 다시 불러온 뒤 새 팝업을 열 때 예전 것(예전 사진·내용)을 걷는다

export async function render({ main, params = [] }) {
  if (params[0]) { keep.id = params[0]; keep.tab = params[1] === "curriculum" ? "curriculum" : "profile"; keep.unit = null; keep.edit = null; } // 진행 네비
  const reload = () => render({ main });
  main.replaceChildren(head("강사", "홈페이지 노출과 이번 제출을 확인합니다. 강사를 누르면 프로필과 커리큘럼이 팝업으로 열립니다."));
  const body = h("div");
  main.append(body);
  await fill(body, async () => {
    const [people, depts, links, drafts, rows, cat, isubs] = await Promise.all([
      data.instructors(), data.all("departments"), data.instructorDepartments(), data.profileDrafts(),
      data.curricula((q) => q.order("sort_order", { nullsFirst: false })), data.catalog(), data.all("instructor_subjects"),
    ]);
    const deptName = new Map(depts.map((d) => [d.id, d.name]));
    const units = curriculumUnits(rows);
    const view = people.map((p) => ({
      ...p,
      depts: links.filter((l) => l.instructor_id === p.id).map((l) => deptName.get(l.department_id)).filter(Boolean),
      draft: drafts.find((d) => d.instructor_id === p.id && d.status === "pending"),
      units: instructorUnits(p, units, isubs, links, cat),
    }));
    const msg = h("div");
    const listBox = h("section", { class: "box" });
    let pop = null;
    const picksWidth = widestTitle(view.flatMap((p) => p.units.map((u) => unitTitleOf(u, cat))));
    const list = (people) => table([
      ["이름", (p) => p.name],
      ["학과", (p) => p.depts.join(", ") || "—"],
      ["홈페이지 노출", (p) => toggleSwitch(listed[p.id], `${p.name} 홈페이지 노출([사이트 적용] 때 반영, 계정 로그인과는 상관없음)`, (next) => { listed[p.id] = next; draw(); })],
      ["직접 작성", (p) => (p.account_uid ? "가능" : pill("학과장이 대신 씀", "neutral"))], // 쌤톡 계정이 연결돼야 강사가 직접 씀
      ["이번 제출", (p) => {
        const n = p.units.filter((u) => u.pending.length).length;
        const marks = [p.draft && pill("프로필"), n && pill(`커리큘럼 ${n}건`)].filter(Boolean);
        return marks.length ? h("div", { class: "chips" }, marks) : "—";
      }],
    ], people, { onPick: (p) => { keep.id = p.id; keep.unit = null; openPop(p); } });
    // 거르기: 이름(검색), 학과(드롭다운), 홈페이지 노출(On/Off)
    const deptOpts = [...new Set(view.flatMap((p) => p.depts))].sort((a, b) => a.localeCompare(b, "ko"));
    const filter = filterBar([
      { key: "name", label: "이름" },
      { key: "dept", label: "학과", options: [["", "전체 학과"], ...deptOpts.map((d) => [d, d])] },
      { key: "listed", label: "홈페이지 노출", options: [["", "전체"], ["on", "On"], ["off", "Off"]] },
    ], () => draw());
    const shown = () => view.filter((p) => hasText(p.name, filter.values.name)
      && (!filter.values.dept || p.depts.includes(filter.values.dept))
      && (!filter.values.listed || (filter.values.listed === "on") === !!listed[p.id]));
    const draw = () => {
      const rowsNow = shown();
      listBox.replaceChildren(h("h3", {}, rowsNow.length === view.length ? `강사 ${view.length}명` : `강사 ${rowsNow.length}명 (전체 ${view.length}명)`),
        rowsNow.length ? list(rowsNow) : empty("조건에 맞는 강사가 없습니다"));
    };
    // 팝업: 다시 그려도(탭·과목 바꿈) 같은 팝업 안에서
    const openPop = (p) => {
      const inner = h("div", { class: "modal-body" });
      const popMsg = h("div");
      const editBtn = h("button", { type: "button", class: "btn primary", hidden: true }, "수정");
      // 프로필 탭: [정보 수정] = 학과장·관리자가 강사 정보를 직접 고침(오른쪽 아래 창으로 반영)
      const infoBtn = h("button", { type: "button", class: "btn primary", hidden: true, onclick: () => instructorForm(p, { cat, links, isubs, reload }) }, "정보 수정");
      const accountBtn = h("button", { type: "button", class: "btn", hidden: true, onclick: () => accountForm(p, view, reload) }, p.account_uid ? "계정 연결 ✓" : "계정 연결");
      const aiHead = h("button", { type: "button", class: "btn", hidden: true }, "AI 문장 다듬기"); // 수정 중일 때 [수정] 왼쪽
      const again = () => {
        inner.replaceChildren(popMsg,
          h("div", { class: "row" }, h("span", { class: "muted" }, p.depts.join(", ")), pill(p.is_listed ? "홈페이지 노출" : "홈페이지 숨김", p.is_listed ? "" : "neutral")),
          tabs([["profile", "프로필"], ["curriculum", "커리큘럼"]], keep.tab, (t) => { keep.tab = t; again(); }),
          h("div", { class: "modal-main" }, keep.tab === "profile" ? h("section", { class: "box profile-box" }, profile(p, { msg: popMsg, reload })) : curriculum(p, cat, { msg: popMsg, reload, again, editBtn, aiHead })));
        if (keep.tab === "profile") { editBtn.hidden = true; aiHead.hidden = true; }
        infoBtn.hidden = keep.tab !== "profile";
        accountBtn.hidden = keep.tab !== "profile";
      };
      again();
      pop?.close();
      // 다시 불러오기 전 팝업은 묻지 않고 걷기만 한다(고치던 커리큘럼 work와 보던 강사 keep은 그대로 이어 감)
      shownPop?.close?.();
      shownPop?.remove();
      pop = modal(p.name, inner, {
        beforeClose: () => (!p.units.some((u) => unsaved(`curriculum:${u.key}`)) || confirm("임시 저장하지 않은 바뀐 내용이 있습니다. 닫으면 사라집니다. 닫을까요?"))
          && (!p.units.some(pendingChanged) || confirm("확정하지 않은 고친 내용이 있습니다. 닫으면 사라집니다. 닫을까요?")),
        onClose: () => { for (const u of p.units) { untrack(`curriculum:${u.key}`); work.delete(u.key); } keep.id = null; keep.edit = null; pop = null; shownPop = null; redrawPop = null; },
        actions: [accountBtn, infoBtn, aiHead, editBtn],
      });
      shownPop = pop.dlg;
      // 모든 강사 팝업이 같은 너비: 왼쪽 과목 칸 = 가장 긴 과목 이름이 다 보이는 너비, 오른쪽 = 단계 4개
      pop.dlg.style.setProperty("--picks", `${picksWidth}px`);
      pop.dlg.style.width = `min(calc(100vw - 32px), ${picksWidth + 16 + 900}px)`;
    };
    // 홈페이지 노출: 스위치는 화면에서만 바뀌고 [사이트 적용] 때 반영(사용자 요청 2026-11-19)
    const base = Object.fromEntries(view.map((p) => [p.id, !!p.is_listed]));
    const listed = { ...base };
    track({
      id: "instructors-listed", title: "홈페이지 노출", baseline: base,
      read: () => ({ ...listed }), write: (st) => { Object.assign(listed, st); draw(); },
      apply: async (st) => {
        for (const p of view) if (st[p.id] !== base[p.id]) await data.call("comsw_v4_set_instructor_listed", { p_id: p.id, p_listed: st[p.id] });
      },
      onApplied: reload,
    });
    draw();
    const again = view.find((p) => p.id === keep.id);
    if (again && params[2]) keep.unit = again.units.find((u) => u.subject_id === params[2] && (params[3] ? u.set_id === params[3] : !u.vacation))?.key ?? keep.unit; // [3] = 방학 특강
    if (again) setTimeout(() => openPop(again)); // 확정 뒤 다시 불러오면 보던 팝업을 다시 연다
    // [+ 강사 추가]: 거르기 줄 오른쪽. 학과장·관리자가 직접 입력(바로 만듦, 홈페이지 노출은 꺼진 채로)
    filter.el.append(h("button", { type: "button", class: "btn primary", style: "margin-left:auto", onclick: () => instructorForm(null, { cat, links, isubs, reload }) }, "+ 강사 추가"));
    return [await publishBanner(data.unpublished), msg, filter.el, listBox];
  });
}

function profile(p, { msg, reload }) {
  const d = p.draft;
  // 옵저버: 검토 대기 제출본(강사 원본 사진 등)은 가리고 공개 중인 프로필만
  const hiddenNote = data.isReadOnly() ? note(`검토 대기 중인 프로필 제출본(강사가 올린 원본 사진 등)은 ${data.HIDDEN}`) : null;
  // 사진은 팝업 높이 안에 다 보이게(스크롤 없이 최대한 크게), 글은 넘치면 글 쪽만 스크롤
  if (!d) return h("div", { class: "profile-grid" },
    h("div", { class: "profile-text" }, hiddenNote, h("h4", {}, "공개 중"), dl([["이름", p.name], ["경력", p.career], ["한마디", p.message]])),
    h("div", { class: "profile-photo" }, h("h4", {}, "사진"), media(p.photo_url)));
  const f = { career: d.career ?? "", message: d.message ?? "" };
  const area = (k, rows) => h("textarea", { rows, value: f[k], style: "width:100%", oninput: (e) => { f[k] = e.target.value; } });
  const photoBtn = h("button", { type: "button", class: "btn" }, d.photo_url ? "AI 프로필 사진 다시 만들기" : "AI 프로필 사진 만들기");
  photoBtn.onclick = () => busy(photoBtn, msg, async () => {
    if (!d.source_asset_id) throw new Error("강사가 올린 본인 사진이 없습니다");
    const { getServices } = await import("../../../admin/js/services.mjs");
    await getServices().generateProfile(p.id);
    await reload(); // 새로 불러올 때까지 '처리 중...'
  });
  // 강사 원본(비공개): 탭을 처음 열 때 한 번만 불러오고, 실패하면 다음에 다시
  let loaded = null;
  const loadSource = () => (loaded ??= data.profileSource(d.source_asset_id).catch((err) => { loaded = null; throw err; }));
  let chosen = null; // 공개할 사진: 'source' | 'ai' | null(지금 홈페이지 사진 그대로). [확정] 때 반영
  let sourceUrl = null; // 원본을 공개용으로 올린 주소(확정이 실패해 다시 눌러도 또 올리지 않게)
  const publicUrl = async () => {
    if (chosen === "ai") return d.photo_url;
    if (chosen !== "source") return null;
    if (!sourceUrl) {
      const blob = await (await fetch(await loadSource())).blob();
      sourceUrl = (await data.upload(new File([blob], `profile.${blob.type.split("/")[1]}`, { type: blob.type }), "image")).url;
    }
    return sourceUrl;
  };
  const ok = h("button", { type: "button", class: "btn primary instant" }, "확정");
  ok.onclick = () => busy(ok, msg, async () => {
    const what = chosen === "source" ? "사진: 강사가 올린 원본을 그대로 공개합니다. 원본을 공개해도 되는지 강사에게 확인한 뒤 확정해주세요."
      : chosen === "ai" ? "사진: AI로 만든 사진을 공개합니다."
      : "사진은 바뀌지 않습니다(지금 홈페이지 사진 그대로)." + (d.source_asset_id ? " 바꾸려면 [취소]를 누르고 강사업로드·AI 수정 탭에서 [이 사진으로 공개]를 누르세요." : "");
    if (!confirm(`${p.name} 프로필을 확정할까요? 홈페이지에 바로 반영됩니다(노출 설정은 그대로).\n\n${what}`)) return;
    await data.call("comsw_v4_confirm_profile", { p_instructor: p.id, p_updated_at: d.updated_at, p_career: f.career, p_message: f.message, p_photo_url: await publicUrl() });
    await reload();
  });
  // 사진 탭: 홈페이지(지금 공개) / 강사업로드(비공개 원본) / AI 수정. 뒤의 둘은 [이 사진으로 공개]로 공개할 사진을 고른다(다시 누르면 고르지 않음).
  const photoBox = h("div", { class: "profile-photo" });
  let source;
  const drawPhoto = (tab) => {
    const has = tab === "source" ? !!d.source_asset_id : tab === "ai" ? !!d.photo_url : false;
    const refused = tab === "source" && d.source_consent === false;
    const on = has && chosen === tab;
    const [pic, text] = tab === "home" ? [media(p.photo_url), p.photo_url ? "지금 홈페이지에 나오는 사진입니다." : "홈페이지에 나오는 사진이 없습니다."]
      : tab === "source" ? (has
        ? [source ??= sourcePhoto(loadSource), refused ? "강사가 사진 사용에 동의하지 않아 쓸 수 없습니다." : "강사가 올린 원본입니다."]
        : [media(""), "이번 제출에 강사가 올린 사진이 없습니다."])
      : [media(d.photo_url), has ? "AI로 만든 사진입니다." : d.source_asset_id ? "아직 만들지 않았습니다." : "강사가 올린 사진이 없어 만들 수 없습니다."];
    const state = !has || refused ? "" : on ? " [확정]하면 이 사진이 홈페이지에 공개됩니다." : " 홈페이지에 쓰려면 [이 사진으로 공개]를 누르세요.";
    const pub = has ? h("button", { type: "button", class: on ? "btn primary" : "btn", "aria-pressed": String(on), disabled: refused,
      onclick: () => { chosen = on ? null : tab; drawPhoto(tab); } }, on ? "✓ 이 사진으로 공개" : "이 사진으로 공개") : null;
    photoBox.replaceChildren(
      tabs([["home", "홈페이지"], ["source", "강사업로드"], ["ai", "AI 수정"]].map(([v, l]) => [v, chosen === v ? `✓ ${l}` : l]), tab, drawPhoto, "photo-tabs"),
      pic, h("p", { class: "muted" }, text + state), h("div", { class: "actions" }, d.source_asset_id ? photoBtn : null, pub));
  };
  drawPhoto(d.photo_url ? "ai" : "home");
  return h("div", { class: "profile-wrap" },
    note("이번 제출입니다. 고친 문구로 확정하며, 확정 전에는 홈페이지에 공개되지 않습니다. 강사 원문은 기록에 남습니다."),
    h("div", { class: "profile-grid" },
      h("div", { class: "profile-text" }, dl([["이름", d.name]]), h("h4", {}, "경력"), area("career", 6), h("h4", {}, "한마디"), area("message", 3)),
      photoBox),
    h("div", { class: "actions" }, ok));
}

// 과목 칸 이름 '과목 · 일반/특강'
function unitTitleOf(u, cat) {
  const subj = cat.subjects.find((x) => x.id === u.subject_id)?.name ?? "(삭제된 과목)";
  const vac = cat.vacations.find((v) => v.id === u.set_id);
  return `${subj} · ${vac ? vac.name : u.vacation ? "방학 특강" : "일반"}`;
}

// 담당 과목은 제출 전에도 강사 팝업에 보인다. 작성용 일반 탭은 강사 소속 학과와 과목이
// 함께 연결된 학과에서 고른다. 연결이 없으면 목록에는 남기고 연결 안내를 보여 준다.
function instructorUnits(person, submitted, assignments, departmentLinks, cat) {
  const existing = submitted.filter((u) => u.instructor_id === person.id);
  const ownDepartments = new Set(departmentLinks.filter((l) => l.instructor_id === person.id).map((l) => l.department_id));
  const subjects = new Map(data.general(cat).map((s) => [s.id, s]));
  const assigned = assignments.filter((a) => a.instructor_id === person.id && subjects.has(a.subject_id))
    .sort((a, b) => (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity));
  const missing = assigned.filter((a) => !existing.some((u) => u.subject_id === a.subject_id && !u.vacation));
  const placeholders = missing.map((a) => {
    const department = cat.links.find((l) => l.subject_id === a.subject_id && ownDepartments.has(l.department_id))?.department_id;
    const name = cat.departments.find((d) => d.id === department)?.name;
    const set = department ? cat.sets.find((s) => !s.is_vacation && (s.department_id === department || (name && s.name === name))) : null;
    return { key: `${person.id}|${a.subject_id}|${set?.id ?? "unlinked"}|0`, instructor_id: person.id,
      subject_id: a.subject_id, set_id: set?.id ?? null, vacation: false, approved: [], pending: [] };
  });
  // 담당에서 뺀 과목(일반)의 자료는 지우지 않고 '담당 아님'으로 맨 아래. 검수할 제출이 있으면 그대로 위에. 방학 특강은 담당과 상관없음.
  // 담당 과목 중 방학 과목(학과에 없는 과목)은 그 과목이 든 방학 특강마다 빈 칸(학과장이 대신 쓰기). 특강에 없으면 안내 칸
  const vacIds = new Set(cat.vacations.map((v) => v.id));
  const vacAssigned = assignments.filter((a) => a.instructor_id === person.id && !subjects.has(a.subject_id)
    && cat.subjects.some((x) => x.id === a.subject_id && x.is_vacation && !x.deleted_at));
  for (const a of vacAssigned) {
    const sets = cat.vacLinks.filter((l) => l.subject_id === a.subject_id && vacIds.has(l.set_id)).map((l) => l.set_id);
    if (!sets.length && !existing.some((u) => u.subject_id === a.subject_id)) {
      placeholders.push({ key: `${person.id}|${a.subject_id}|novac|1`, instructor_id: person.id, subject_id: a.subject_id, set_id: null, vacation: true, approved: [], pending: [] });
    }
    for (const sid of sets) if (!existing.some((u) => u.subject_id === a.subject_id && u.set_id === sid)) {
      placeholders.push({ key: `${person.id}|${a.subject_id}|${sid}|1`, instructor_id: person.id, subject_id: a.subject_id, set_id: sid, vacation: true, approved: [], pending: [] });
    }
  }
  const mine = new Set(assigned.map((a) => a.subject_id));
  const vacs = new Set(cat.vacations.map((v) => v.id));
  for (const u of existing) u.off = !u.vacation && !vacs.has(u.set_id) && !u.pending.length && !mine.has(u.subject_id);
  return [...existing.filter((u) => !u.off), ...placeholders, ...existing.filter((u) => u.off)];
}
// 가장 긴 이름이 한 줄에 다 보이는 왼쪽 칸 너비(px): 글자 폭 + '이번 제출' 표시 + 안쪽 여백·스크롤 막대
function widestTitle(titles) {
  const ctx = globalThis.document?.createElement("canvas").getContext?.("2d");
  if (ctx) ctx.font = "700 13px 'Malgun Gothic', system-ui, sans-serif";
  const w = Math.max(0, ...titles.map((t) => (ctx ? ctx.measureText(t).width : t.length * 13)));
  return Math.ceil(Math.max(180, w + 24 + 70 + 40 + 16));
}

function curriculum(p, cat, { msg, reload, again, editBtn, aiHead }) {
  if (editBtn) editBtn.hidden = true;
  if (aiHead) aiHead.hidden = true;
  if (!p.units.length) return empty("담당 과목이 없습니다. 강사 프로필의 정보 수정에서 담당 과목을 지정해주세요.");
  const subj = new Map(cat.subjects.map((s) => [s.id, s.name]));
  const setName = new Map(cat.sets.map((s) => [s.id, s.name]));
  const unitTitle = (u) => unitTitleOf(u, cat);
  const sel = p.units.find((u) => u.key === keep.unit) ?? p.units.find((u) => u.pending.length) ?? p.units[0];
  const pickBtn = (u) => h("button", { type: "button", "aria-pressed": String(u === sel), title: unitTitle(u),
    onclick: () => { if (!canSwitch()) return; keep.unit = u.key; again(); } }, unitTitle(u), " ", u.pending.length ? pill("이번 제출") : null);
  const off = p.units.filter((u) => u.off);
  const picks = h("div", { class: "picks" }, p.units.filter((u) => !u.off).map(pickBtn),
    off.length ? h("div", { class: "picks-off" }, h("b", {}, `담당 아님 ${off.length}개`), h("span", { class: "muted" }, " 강사 소개에 안 나옴")) : null, off.map(pickBtn));
  return h("div", { class: "side-list" }, box("과목", picks), [sel].map((u) => {
    if (!u.pending.length && !u.approved.length) return newCurriculum(p, u, cat, { msg, reload, again, editBtn });
    const now = u.pending.length ? u.pending : u.approved;
    const st = stepState(now.length);
    const vac = cat.vacations.some((v) => v.id === u.set_id);
    const title = `${subj.get(u.subject_id) ?? "(삭제된 과목)"} · ${vac ? setName.get(u.set_id) : "일반"}`;
    const top = h("div", {}, h("div", { class: "row" }, h("h3", {}, title),
      h("div", { class: "actions" }, u.off ? pill("담당 아님", "neutral") : null, pill(u.pending.length ? "이번 제출(검수 전)" : "검수 완료", u.pending.length ? "" : "neutral"), pill(st.label, st.kind))),
      vac ? siteSpot("방학 특강 페이지 › 강사 커리큘럼(홈페이지 문구, 비면 원래 문구)", "vacation.html")
        : siteSpot("강사별 커리큘럼 › 강사 › 과목 단계(홈페이지 문구, 비면 원래 문구)", instructorLink(p, u, cat)),
      u.off ? note("담당 과목이 아니라서 홈페이지 강사 소개에 나오지 않습니다(자료는 보관). 프로필의 [정보 수정]에서 담당 과목에 넣으면 다시 나옵니다.") : null);
    const editing = !u.pending.length && keep.edit === u.key;
    // 팝업 위쪽 [수정]: 검수 완료일 때만(보기 ↔ 고치기)
    if (editBtn) {
      editBtn.hidden = !!u.pending.length;
      editBtn.textContent = editing ? "돌아가기" : "수정";
      editBtn.onclick = () => {
        const id = `curriculum:${u.key}`;
        if (editing) {
          if (unsaved(id) && !confirm("임시 저장하지 않은 바뀐 내용이 있습니다. 수정을 끝내면 사라집니다. 계속할까요?")) return;
          untrack(id); work.delete(u.key); keep.edit = null;
        } else keep.edit = u.key;
        again();
      };
    }
    if (!u.pending.length && !editing) {
      return h("div", { class: "box" }, top, h("div", { class: "steps" }, now.map((r) => h("div", { class: "step" },
        h("b", {}, r.step_label), h("p", {}, r.summary || r.written || "—"), r.media_url ? media(r.media_url) : h("div", { class: "media" }, h("span", { class: "muted" }, "이미지 없음"))))));
    }
    // 이번 제출 검수 / 검수 완료 수정(학과장·관리자는 언제든 모두 고침): 단계 목록 = [{key, id?, updated_at?, written, summary, media}] 화면 순서
    // 원래 문구·홈페이지 문구·이미지 고치기, [+ 단계 추가](4단계까지), 4단계를 넘으면 ×로 지우기. 번호는 화면 순서대로 1단계부터.
    const pending = !!u.pending.length;
    const rows = pending ? u.pending : u.approved;
    const base = stepsOf(rows);
    if (!work.has(u.key) || !Array.isArray(work.get(u.key).steps)) work.set(u.key, JSON.parse(JSON.stringify(base))); // 예전 형식 임시 저장은 새로
    const w = work.get(u.key);
    const byId = new Map(rows.map((r) => [r.id, r]));
    const toPayload = (x) => [
      ...x.steps.map((st) => (st.id ? { id: st.id, updated_at: byId.get(st.id)?.updated_at, written: st.written, summary: st.summary, media_url: st.media } : { written: st.written, summary: st.summary, media_url: st.media })),
      ...rows.filter((r) => !x.steps.some((st) => st.id === r.id)).map((r) => ({ id: r.id, updated_at: r.updated_at, delete: true })),
    ];
    const trackId = `curriculum:${u.key}`;
    redrawPop = again;
    // 이번 제출(검수 전)은 오른쪽 아래 창 없이 [확정] 하나로(고친 것도 함께 확정, 2026-12-10 사용자 결정 (가))
    if (!pending && !isTracked(trackId)) {
      track({
        id: trackId, slot: "curriculum", title: `${p.name} · ${title}`, baseline: base,
        read: () => work.get(u.key) ?? base,
        write: (x) => { work.set(u.key, JSON.parse(JSON.stringify(Array.isArray(x?.steps) ? x : base))); if (!pending) keep.edit = u.key; redrawPop?.(); },
        apply: (x) => {
          if (pending && x.steps.length !== 4) throw new Error(`4단계가 되어야 확정할 수 있습니다(지금 ${x.steps.length}단계)`);
          return data.call(pending ? "comsw_v4_confirm_curriculum" : "comsw_v4_edit_curriculum", {
            p_instructor: u.instructor_id, p_set: u.set_id, p_subject: u.subject_id, p_steps: toPayload(x),
          });
        },
        onApplied: () => { work.delete(u.key); keep.edit = null; reload(); },
      });
    }
    const aiOn = new Map();
    const areas = new Map();
    let added = 0;
    const card = (st, idx) => {
      const label = `${idx + 1}단계`;
      const area = h("textarea", { rows: 3, value: st.summary, placeholder: "비우면 원래 문구가 그대로 공개됩니다", style: "width:100%",
        "aria-label": `${label} 홈페이지 문구`, oninput: (e) => { st.summary = e.target.value; } });
      areas.set(st.key, area);
      if (!aiOn.has(st.key)) aiOn.set(st.key, true);
      const imgView = () => (st.media ? media(st.media) : h("div", { class: "media" }, h("span", { class: "muted" }, "이미지 없음")));
      const change = async () => {
        const url = await pickImage(`${label} 이미지 바꾸기`);
        if (url) { st.media = url; img.replaceChildren(imgView()); check(); }
      };
      const img = h("button", { type: "button", class: "img-pick", title: "눌러서 이미지 바꾸기", "aria-label": `${label} 이미지 바꾸기`, onclick: change }, imgView());
      const original = h("textarea", { rows: 3, value: st.written, "aria-label": `${label} 원래 문구`, placeholder: "강사가 쓴 원래 문구", style: "width:100%",
        oninput: (e) => { st.written = e.target.value; } });
      const del = w.steps.length > 4
        ? h("button", { type: "button", class: "step-x", title: "이 단계 지우기(4단계를 넘는 것만)", "aria-label": `${label} 지우기`,
          onclick: () => { w.steps = w.steps.filter((x) => x !== st); check(); again(); } }, "×")
        : null;
      return h("div", { class: "step step-col" }, del, h("b", {}, label, st.id ? null : h("span", { class: "pill", style: "margin-left:6px" }, "새 단계")),
        h("h4", { style: "margin:4px 0" }, "원래 문구"), original, img,
        h("button", { type: "button", class: "btn small", style: "margin-top:6px;align-self:flex-start", onclick: change }, "이미지 수정"),
        h("div", { class: "step-foot" }, h("h4", {}, "홈페이지 문구"), area,
          h("label", { class: "rm-sync" }, h("input", { type: "checkbox", checked: aiOn.get(st.key), "aria-label": `${label} AI 문장 다듬기`,
            onchange: (e) => aiOn.set(st.key, e.target.checked) }), "AI 다듬기")));
    };
    // [AI 문장 다듬기]: 체크한 단계만, 원래 문구를 바탕으로, 동시에. 검수 완료 수정 중이면 팝업 위쪽 버튼
    const aiBtn = editing && aiHead ? aiHead : h("button", { type: "button", class: "btn" }, "AI 문장 다듬기");
    aiBtn.hidden = false;
    aiBtn.onclick = () => busy(aiBtn, msg, async () => {
      const targets = w.steps.filter((st) => aiOn.get(st.key) && st.written.trim());
      if (!targets.length) throw new Error("다듬을 단계를 체크하고 원래 문구를 써주세요");
      const outs = await Promise.all(targets.map((st) => data.ai("week", st.written)));
      targets.forEach((st, n) => { st.summary = outs[n]; areas.get(st.key).value = outs[n]; });
    });
    // [+ 단계 추가]: 4단계까지
    const addBtn = w.steps.length < 4 ? h("button", { type: "button", class: "btn", onclick: () => {
      w.steps = [...w.steps, { key: `new-${Date.now()}-${added++}`, id: null, written: "", summary: "", media: "" }];
      check(); again();
    } }, "+ 단계 추가") : null;
    // 이번 제출: [확정](4단계일 때). 고친 것도 함께 확정
    let ok = null;
    if (pending) {
      ok = h("button", { type: "button", class: "btn primary instant", disabled: w.steps.length !== 4 }, "확정");
      ok.onclick = () => busy(ok, msg, async () => {
        if (w.steps.some((st) => !st.id && !st.written.trim())) throw new Error("새 단계에 원래 문구를 써주세요");
        if (!confirm(`${p.name} · ${title}을(를) 확정할까요? 이 4단계가 홈페이지에 바로 반영되고, 예전 검수본은 보관됩니다.`)) return;
        await data.call("comsw_v4_confirm_curriculum", { p_instructor: u.instructor_id, p_set: u.set_id, p_subject: u.subject_id, p_steps: toPayload(w) });
        untrack(trackId); work.delete(u.key);
        reload();
      });
    }
    const n = w.steps.length;
    return h("div", { class: "box" }, top,
      pending && n !== 4 ? note(n < 4 ? `지금 ${n}단계입니다. [+ 단계 추가]로 4단계를 채우면 확정할 수 있습니다(새 단계에는 원래 문구를 써주세요).`
        : `지금 ${n}단계입니다. 4단계를 넘는 단계는 오른쪽 위 ×로 지워 4단계로 만들면 확정할 수 있습니다.`) : null,
      editing ? note("검수 완료 커리큘럼을 고칩니다. 바꾸면 오른쪽 아래 창에서 [임시 저장]·[사이트 적용]을 누릅니다. 이미지를 누르면 바꿀 수 있습니다.") : null,
      editing && n > 4 ? note(`지금 ${n}단계입니다. 4단계를 넘는 단계는 오른쪽 위 ×로 지울 수 있습니다(저장하면 남은 단계가 1단계부터 다시 번호가 매겨집니다).`) : null,
      h("div", { class: "steps" }, w.steps.map(card)),
      h("div", { class: "actions end", style: "margin-top:12px" }, addBtn, editing && aiHead ? null : aiBtn, ok));
  })[0]);
}

// [홈페이지에서 보기]: 강사별 커리큘럼에서 그 학과·강사·과목 커리큘럼까지 바로 열기(2026-12-08)
function instructorLink(p, u, cat) {
  const set = cat.sets.find((s) => s.id === u.set_id);
  const dept = cat.departments.find((d) => d.id === set?.department_id)?.name ?? set?.name ?? "";
  const subject = cat.subjects.find((s) => s.id === u.subject_id)?.name ?? "";
  return `Curriculum_full.html?view=instructors&dept=${encodeURIComponent(dept)}&instructor=${encodeURIComponent(p.name ?? "")}&subject=${encodeURIComponent(subject)}`;
}

function newCurriculum(p, u, cat, { msg, reload, again, editBtn }) {
  if (editBtn) editBtn.hidden = true;
  const title = unitTitleOf(u, cat);
  if (!u.set_id) return box(null, h("h3", {}, title), u.vacation
    ? note("이 방학 과목이 들어간 방학 특강이 없습니다. 방학 특강 메뉴에서 특강에 과목을 넣은 뒤 다시 열어주세요.")
    : note("이 담당 과목이 강사의 소속 학과에 연결되어 있지 않거나 학과의 일반 커리큘럼 탭이 없습니다. 학과·과목의 학과 구성에 과목을 넣은 뒤 다시 열어주세요."));
  const base = { steps: Array.from({ length: 4 }, () => ({ written: "", media_url: "" })) };
  if (!work.has(u.key)) work.set(u.key, JSON.parse(JSON.stringify(base)));
  const state = work.get(u.key);
  const id = `curriculum:${u.key}`;
  redrawPop = again;
  if (!isTracked(id)) track({
    id, slot: "curriculum", title: `${p.name} · ${title}`, baseline: base, applyLabel: "학과장에게 제출",
    read: () => work.get(u.key) ?? base,
    write: (x) => { work.set(u.key, JSON.parse(JSON.stringify(x))); redrawPop?.(); },
    apply: async (x) => {
      if (x.steps.length !== 4 || x.steps.some((s) => !s.written.trim())) throw new Error("1~4단계 수업 내용을 모두 써주세요");
      await data.call("comsw_submit_curriculum", { p_set_id: u.set_id, p_vacation: !!u.vacation, p_instructor_id: p.id,
        p_subjects: [{ subject_id: u.subject_id, steps: x.steps.map((s, i) => ({ step_label: `${i + 1}단계`, written: s.written.trim(), media_url: s.media_url || "" })) }] });
    },
    onApplied: () => { work.delete(u.key); reload(); },
  });
  return box(null, h("div", { class: "row" }, h("h3", {}, title), pill("아직 제출 전", "neutral")),
    cat.vacations.some((v) => v.id === u.set_id) ? siteSpot("방학 특강 페이지 › 강사 커리큘럼(확정 후)", "vacation.html")
      : siteSpot("강사별 커리큘럼 › 강사 › 과목 단계(확정 후)", instructorLink(p, u, cat)),
    note("이 강사의 담당 과목입니다. 학과장·관리자가 4단계를 대신 작성해 제출하면 검수 전 자료로 저장됩니다. 이후 이 화면에서 확정할 수 있습니다."),
    h("div", { class: "steps" }, state.steps.map((step, i) => {
      const label = `${i + 1}단계`;
      const image = h("button", { type: "button", class: "img-pick", "aria-label": `${label} 이미지 바꾸기`,
        onclick: async () => { const url = await pickImage(`${label} 이미지`, "curriculum"); if (url) { step.media_url = url; check(); again(); } } },
      step.media_url ? media(step.media_url) : h("div", { class: "media" }, h("span", { class: "muted" }, "이미지 없음 · 눌러서 올리기")));
      return h("div", { class: "step step-col" }, h("b", {}, label),
        h("h4", {}, "원래 문구"), h("textarea", { rows: 6, value: step.written, "aria-label": `${label} 원래 문구`,
          oninput: (e) => { step.written = e.target.value; } }), image);
    })));
}

// [계정 연결] 팝업(2026-12-08): 쌤톡 교육부 회원 중 이 강사의 계정을 고름(★ = 이름이 같음). 연결하면 강사가 직접 '내 커리큘럼'·'내 프로필'을 씀.
// 묻고 바로 반영(홈페이지와는 상관없음, 2026-12-10). 다른 강사에 연결된 회원이면 같은 확인에서 옮긴다고 알린다.
function accountForm(p, people, reload) {
  const msg = h("div");
  const list = h("div");
  const search = h("input", { type: "search", placeholder: "이름·아이디 검색", "aria-label": "쌤톡 회원 검색", oninput: () => draw() });
  const key = (x) => String(x ?? "").replace(/\s+/g, "");
  let members = null;
  const owner = (uid) => people.find((x) => x.account_uid === uid);
  const save = (btn, m) => busy(btn, msg, async () => {
    const uid = m?.uid ?? null;
    const other = uid ? owner(uid) : null;
    if (uid && !confirm(`'${p.name}' 강사에 쌤톡 계정을 연결할까요?\n  쌤톡 이름: ${m.name} · 아이디: ${m.username || "—"} · 쌤톡 학과: ${m.majors.join(", ") || "—"}`
      + (other && other.id !== p.id ? `\n\n지금 '${other.name}' 강사에 연결돼 있어 '${p.name}' 강사로 옮깁니다.` : "")
      + "\n\n연결하면 이 강사가 쌤톡에서 직접 프로필·커리큘럼을 씁니다.")) return;
    if (!uid && !confirm(`'${p.name}' 강사의 계정 연결을 풀까요? 이 강사는 더는 직접 쓸 수 없고 학과장이 대신 씁니다.`)) return;
    await data.linkAccount(p.id, uid, other?.id ?? null);
    pop.close();
    reload();
  });
  const draw = () => {
    if (!members) return;
    const q = key(search.value);
    const same = (m) => key(m.name) === key(p.name);
    const rows = members.filter((m) => !q || key(m.name).includes(q) || key(m.username).includes(q))
      .sort((a, b) => Number(same(b)) - Number(same(a)) || Number(!!owner(a.uid)) - Number(!!owner(b.uid)) || a.name.localeCompare(b.name, "ko"));
    list.replaceChildren(rows.length ? table([
      ["쌤톡 회원", (m) => `${same(m) ? "★ " : ""}${m.name}`],
      ["아이디", (m) => m.username || "—"],
      ["쌤톡 학과", (m) => m.majors.join(", ") || "—"],
      ["지금", (m) => (owner(m.uid)?.id === p.id ? pill("이 강사에 연결됨") : owner(m.uid) ? pill(`${owner(m.uid).name} 강사에 연결됨`, "neutral") : "—")],
      ["", (m) => (owner(m.uid)?.id === p.id ? "" : h("button", { type: "button", class: "btn small instant", onclick: (e) => save(e.currentTarget, m) }, "연결"))],
    ], rows) : empty("맞는 쌤톡 회원이 없습니다"));
  };
  const unlink = p.account_uid ? h("button", { type: "button", class: "btn", onclick: (e) => save(e.currentTarget, null) }, "연결 풀기") : null;
  const pop = modal(`${p.name} 계정 연결`, h("div", { class: "modal-body" },
    note(p.account_uid ? "이 강사는 쌤톡 계정이 연결되어 있어 직접 '내 커리큘럼'·'내 프로필'을 씁니다. 다른 회원을 고르면 바꿉니다."
      : "쌤톡 교육부 회원 중 이 강사를 고르면 연결됩니다(★ = 이름이 같음). 연결하면 강사가 직접 커리큘럼·프로필을 써서 제출합니다. 연결하지 않으면 학과장이 대신 씁니다."),
    msg, search, list), { actions: unlink ? [unlink] : [] });
  list.replaceChildren(h("p", { class: "muted" }, "쌤톡 회원을 불러오는 중..."));
  data.teacherMembers().then((m) => { members = m; draw(); })
    .catch((e) => list.replaceChildren(fail(`쌤톡 회원 목록을 불러오지 못했습니다: ${e.message}`)));
}

// 강사 추가·정보 수정 팝업(학과장·관리자가 직접 입력). p = 기존 강사(없으면 새로)
// 추가: [저장]하면 바로 만듦(홈페이지 노출은 꺼진 채로). 정보 수정: 고치면 오른쪽 아래 창 [임시 저장]·[사이트 적용](2026-12-10)
function instructorForm(p, { cat, links, isubs, reload }) {
  const f = {
    name: p?.name ?? "", career: p?.career ?? "", message: p?.message ?? "", photo_url: p?.photo_url ?? "", gender: p?.gender ?? "",
    is_listed: p ? !!p.is_listed : false,
    departments: p ? links.filter((l) => l.instructor_id === p.id).map((l) => l.department_id) : [],
    subjects: p ? isubs.filter((x) => x.instructor_id === p.id).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((x) => x.subject_id) : [],
  };
  const subjects = data.live(cat.subjects).sort((a, b) => a.name.localeCompare(b.name, "ko"));
  const nameOf = new Map(subjects.map((x) => [x.id, x.name]));
  const popMsg = h("div");
  const form = h("div");
  const drawForm = () => {
    const photo = h("div");
    const drawPhoto = () => photo.replaceChildren(h("button", { type: "button", class: "img-pick", title: "눌러서 사진 바꾸기(파일 고르기·끌어다 놓기)", "aria-label": "강사 사진 바꾸기",
      onclick: async () => { const url = await pickImage("강사 사진", "image"); if (url) { f.photo_url = url; drawPhoto(); check(); } } },
    f.photo_url ? media(f.photo_url) : h("div", { class: "media" }, h("span", { class: "muted" }, "사진 없음 · 눌러서 올리기"))));
    drawPhoto();
    const deptBox = h("div", { class: "chips" }, cat.departments.map((d) => h("label", { class: "check-chip" },
      h("input", { type: "checkbox", checked: f.departments.includes(d.id), onchange: (e) => { f.departments = e.target.checked ? [...f.departments, d.id] : f.departments.filter((x) => x !== d.id); } }), d.name)));
    // 담당 과목: 고른 과목만 알약(× 빼기), [과목 검색] 팝업에서 골라 더한다
    const subjList = h("div", { class: "chips" });
    const drawSubjects = () => subjList.replaceChildren(...(f.subjects.length ? f.subjects.map((id) => h("span", { class: "pick-chip" }, nameOf.get(id) ?? "(삭제된 과목)",
      h("button", { type: "button", "aria-label": `${nameOf.get(id)} 빼기`, title: "빼기", onclick: () => { f.subjects = f.subjects.filter((x) => x !== id); drawSubjects(); } }, "×")))
      : [h("span", { class: "muted" }, "고른 과목이 없습니다")]));
    drawSubjects();
    const field = (label, el) => h("label", { class: "form-field" }, h("b", {}, label), el);
    const inner = h("div", { class: "inst-form" },
        h("div", {},
          field("이름", h("input", { value: f.name, "aria-label": "강사 이름", oninput: (e) => { f.name = e.target.value; } })),
          // 성별·홈페이지 노출 칸은 뺌(2026-11-26 사용자 요청). 성별은 원래 값을 그대로 보내고, 홈페이지 노출은 추가 때만(꺼짐) 보냄.
          // 홈페이지 노출은 강사 목록의 스위치로 바꾼다.
          h("div", { class: "form-field" }, h("b", {}, "학과"), deptBox),
          h("div", { class: "form-field" }, h("div", { class: "row" }, h("b", {}, "담당 과목"),
            h("button", { type: "button", class: "btn small", onclick: () => subjectPicker("담당 과목 고르기", cat, subjects, f.subjects, (ids) => { f.subjects = ids; drawSubjects(); }) }, "과목 검색")), subjList),
          field("경력", h("textarea", { rows: 6, value: f.career, "aria-label": "경력", oninput: (e) => { f.career = e.target.value; } })),
          field("수강생에게 한마디", h("textarea", { rows: 3, value: f.message, "aria-label": "한마디", oninput: (e) => { f.message = e.target.value; } }))),
        h("div", {}, h("b", {}, "사진"), photo, h("p", { class: "muted" }, "사진을 누르면 파일을 고르거나 끌어다 놓을 수 있습니다.")));
    form.replaceChildren(inner);
  };
  drawForm();
  const body = h("div", { class: "modal-body" }, popMsg,
    p ? note("고치면 오른쪽 아래 창이 뜹니다. [사이트 적용]을 눌러야 홈페이지에 반영됩니다.") : null,
    h("div", { class: "modal-main" }, h("section", { class: "box", style: "margin:0" }, form)));
  if (!p) {
    const ok = h("button", { type: "button", class: "btn primary instant make" }, "저장");
    const pop = modal("강사 추가", body, { actions: [ok] });
    pop.dlg.classList.add("modal-fit", "modal-mid");
    ok.onclick = () => busy(ok, popMsg, async () => {
      if (!f.name.trim()) throw new Error("강사 이름을 입력해주세요");
      if (!confirm(`${f.name.trim()} 강사를 추가할까요? 홈페이지 노출은 꺼진 채로 만들어집니다.`)) return;
      const id = await data.call("comsw_v4_save_instructor", { p_id: null, p: { ...f, name: f.name.trim() } });
      if (typeof id === "string" && id) startFlow(id, f.name.trim(), "instructor"); // 새 강사 → 하단 진행 네비
      pop.close();
      await reload();
    });
    return;
  }
  // 정보 수정: 학과는 순서와 상관없이 비교. 홈페이지 노출은 보내지 않음(목록 스위치가 따로 반영, DB는 그대로 둠)
  const tid = `instructor-info:${p.id}`;
  const now = () => { const { is_listed, ...x } = f; return { ...x, departments: [...f.departments].sort() }; };
  const pop = modal(`${p.name} 정보 수정`, body, {
    beforeClose: () => !unsaved(tid) || confirm("임시 저장하지 않은 바뀐 내용이 있습니다. 닫으면 사라집니다. 닫을까요?"),
    onClose: () => untrack(tid),
  });
  pop.dlg.classList.add("modal-fit", "modal-mid");
  track({
    id: tid, title: `${p.name} 강사 정보`, baseline: now(), read: now,
    write: (x) => { Object.assign(f, JSON.parse(JSON.stringify(x))); drawForm(); },
    apply: async (x) => {
      if (!String(x.name ?? "").trim()) throw new Error("강사 이름을 입력해주세요");
      await data.call("comsw_v4_save_instructor", { p_id: p.id, p: { ...x, gender: x.gender ?? "", name: x.name.trim() } });
    },
    onApplied: () => { pop.close(); reload(); },
  });
}

// 커리큘럼 단계 편집 상태: [{key, id, written, summary, media}]
function stepsOf(rows) {
  return { steps: rows.map((r) => ({ key: r.id, id: r.id, written: r.written ?? "", summary: r.summary ?? "", media: r.media_url ?? "" })) };
}
// 이번 제출을 고쳤는데 아직 [확정]하지 않음(창에 안 쌓이므로 닫을 때 따로 묻는다)
function pendingChanged(u) {
  return !!u.pending.length && work.has(u.key) && JSON.stringify(work.get(u.key)) !== JSON.stringify(stepsOf(u.pending));
}
