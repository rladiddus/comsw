// 사이트 편집: 메인 / 학과 대표 / 로딩 / 하단 메뉴 / 로드맵. 바꾸면 떠 있는 창 [임시 저장] / [사이트 적용](그 탭만 공개).
// 고치기는 [수정] → 팝업(이미지는 파일 고르기·끌어다 놓기, 주소는 보이지 않음). 미리보기는 오른쪽.
// 하단 메뉴: 홈페이지처럼 왼쪽 | 가운데 버튼 | 오른쪽, 끌어서 좌우·순서 옮김, 이름은 [수정] 팝업. 이동할 페이지(name)는 그대로라 링크가 안 깨진다.
import * as data from "../data.mjs";
import { h, head, box, tabs, pill, media, fill, empty, note, publishBanner, modal, toggleSwitch, pickImage, busy } from "../ui.mjs";
import { track, check, canSwitch } from "../changes.mjs";

let state = { tab: "main", dept: null, device: "pc" };
const clone = (x) => JSON.parse(JSON.stringify(x));
// 태블릿 메인을 따로 정하기 전 태블릿 홈페이지가 보여 주는 고정 이미지(index_tablet.html TABLET_DEFAULT_IMGS와 같은 주소)
const TABLET_DEFAULT = [
  "https://lh3.googleusercontent.com/d/1tEaMmqNSpCQEBau_K0QeHp4Emcp1RgyC=w1920",
  "https://lh3.googleusercontent.com/d/1c8PeBprYCJUka6DWQ1SRF4tUY7UbxmI0=w1920",
  "https://lh3.googleusercontent.com/d/1d3rV1XPZxZUENI4OkJ2cu1jAv_lcNPwD=w1920",
];

export async function render({ main }) {
  main.replaceChildren(head("사이트 편집", "메인 화면, 학과 대표 화면, 로딩 화면, 하단 메뉴를 고치고 미리 봅니다. 바꾸면 오른쪽 아래 창에서 그 탭만 반영합니다."));
  const body = h("div");
  main.append(body);
  await fill(body, async () => {
    const [mm, mmTablet, depts, loading, menus, settings] = await Promise.all([data.mainMedia(), data.mainMediaTablet(), data.all("departments", (q) => q.order("sort_order", { nullsFirst: false })), data.loadingItems(), data.menus(), data.settings().catch(() => [])]);
    const msg = h("div");
    const out = h("div");
    const banner = await publishBanner(data.unpublished);
    // 탭 하나 = 떠 있는 창에 편집기 하나. get()이 지금 입력, set(x)가 입력을 바꿔 다시 그림.
    const trackTab = (id, title, baseline, get, set, toPayload) => track({
      id: `site:${id}`, slot: "site", title, baseline,
      read: get, write: (x) => { set(clone(x)); },
      apply: (x) => data.call("comsw_v4_save_site", { p_tab: id.split(":")[0], p: toPayload(x) }),
      onApplied: () => render({ main }),
    });
    const draw = () => {
      let view;
      if (state.tab === "main") {
        // PC / 태블릿 따로(태블릿은 저장 함수 p_tab 'main_tablet'). 태블릿에 사용 중인 항목이 없으면 홈페이지 태블릿은 PC 것을 씀.
        const tablet = state.device === "tablet";
        // 태블릿 목록이 비어 있으면 지금 태블릿 홈페이지에 나오는 고정 이미지 3장(문구는 PC 첫 항목)을 보여 줌(id 없음 → 고쳐서 적용하면 태블릿 것으로 새로 저장)
        const usesDefault = tablet && !mmTablet.length;
        const base = usesDefault ? TABLET_DEFAULT.map((url) => ({ url, caption: mm[0]?.caption ?? "", is_active: true }))
          : (tablet ? mmTablet : mm).map((m) => ({ id: m.id, url: m.url, caption: m.caption ?? "", is_active: m.is_active !== false }));
        view = [tabs([["pc", "PC"], ["tablet", "태블릿"]], state.device, (dv) => { if (!canSwitch()) return; state.device = dv; draw(); }, "chips"), h("div", { style: "height:14px" }),
          tablet ? note(usesDefault ? "지금 태블릿 홈페이지에 나오는 기본 이미지 3장입니다(문구는 PC 메인 첫 항목). 고쳐서 [사이트 적용]하면 그때부터 이 목록을 씁니다."
            : "태블릿 홈페이지(index_tablet)에만 나옵니다. 사용 중인 항목이 하나도 없으면 기본 이미지 3장이 나옵니다.") : null,
          listEditor(clone(base), { url: "url", text: "caption", textLabel: "문구", kind: tablet ? "태블릿 메인 이미지·영상" : "메인 이미지·영상", video: true,
            tracked: (items, redraw) => trackTab(tablet ? "main_tablet" : "main", tablet ? "태블릿 메인 화면" : "메인 화면", base, () => items, (x) => { items.splice(0, items.length, ...x); redraw(); }, (x) => ({ items: x })) })];
      } else if (state.tab === "loading") {
        const base = loading.map((l) => ({ id: l.id, image_url: l.image_url, text: l.text ?? "", is_active: l.is_active !== false, font_family: l.font_family, font_size: l.font_size, font_weight: l.font_weight }));
        view = listEditor(clone(base), { url: "image_url", text: "text", textLabel: "로딩 문구", kind: "로딩 이미지",
          tracked: (items, redraw) => trackTab("loading", "로딩 화면", base, () => items, (x) => { items.splice(0, items.length, ...x); redraw(); }, (x) => ({ items: x })) });
      } else if (state.tab === "dept") {
        state.dept = depts.some((d) => d.id === state.dept) ? state.dept : depts[0]?.id;
        const d = depts.find((x) => x.id === state.dept);
        if (!d) { view = [empty("학과가 없습니다")]; } else {
          const base = { id: d.id, image_url: d.image_url ?? "", description: d.description ?? "", name_en: d.name_en ?? "" };
          const f = clone(base);
          const left = h("div");
          const prev = h("div");
          const show = () => {
            prev.replaceChildren(media(f.image_url), h("p", { style: "white-space:pre-wrap" }, f.description), h("p", { class: "muted" }, f.name_en));
            left.replaceChildren(
              h("div", { class: "row" }, h("h3", { style: "margin:0" }, `${d.name} 대표 화면`),
                h("button", { type: "button", class: "btn primary", onclick: edit }, "수정")),
              h("div", { class: "site-field" }, h("b", {}, "대표 이미지"), f.image_url ? media(f.image_url) : h("div", { class: "media" }, h("span", { class: "muted" }, "이미지 없음"))),
              h("div", { class: "site-field" }, h("b", {}, "학과 소개"), h("p", { style: "white-space:pre-wrap;margin:0" }, f.description || "—")),
              h("div", { class: "site-field" }, h("b", {}, "영문 이름"), h("p", { style: "margin:0" }, f.name_en || "—")),
              note("학과 표지만 바뀝니다. 과목 단계 이미지·강사 사진과는 따로입니다."));
          };
          // [수정] 팝업: 이미지(파일 고르기·끌어다 놓기)·학과 소개·영문 이름 → [확인]하면 화면에 넣고 오른쪽 아래 창으로 반영
          const edit = () => editPopup(`${d.name} 대표 화면 수정`, [
            { key: "image_url", label: "대표 이미지", type: "image" },
            { key: "description", label: "학과 소개", type: "text", rows: 6 },
            { key: "name_en", label: "영문 이름", type: "line" },
          ], f, (x) => { Object.assign(f, x); show(); check(); });
          show();
          trackTab(`dept:${d.id}`, `${d.name} 대표 화면`, base, () => f, (x) => { Object.assign(f, x); show(); }, (x) => x);
          view = [tabs(depts.map((x) => [x.id, x.name]), state.dept, (id) => { if (!canSwitch()) return; state.dept = id; draw(); }, "chips"), h("div", { style: "height:14px" }),
            h("div", { class: "two" }, box(null, left), box("미리보기", prev))];
        }
      } else if (state.tab === "roadmap") {
        view = roadmapEditor(settings, trackTab);
      } else {
        view = [menuEditor(menus, trackTab, () => render({ main }))];
      }
      out.replaceChildren(banner, msg, tabs([["main", "메인 화면"], ["dept", "학과 대표 화면"], ["loading", "로딩 화면"], ["menu", "하단 메뉴"], ["roadmap", "로드맵"]], state.tab, (t) => { if (!canSwitch()) return; state.tab = t; msg.replaceChildren(); draw(); }), ...[view].flat(Infinity).filter(Boolean));
    };
    draw();
    return out;
  });
}

// 고치기 팝업: fields = [{key, label, type: image|text|line|video|switch}]. [확인]하면 onOk(바뀐 값). 이미지는 pickImage(주소는 안 보임).
function editPopup(title, fields, values, onOk, { small = false } = {}) {
  const v = clone(values);
  const body = h("section", { class: "box", style: "margin:0" });
  const draw = () => body.replaceChildren(...fields.map((f) => {
    if (f.type === "image") {
      const pickBtn = h("button", { type: "button", class: "img-pick", title: "눌러서 이미지 바꾸기(파일 고르기·끌어다 놓기)", "aria-label": `${f.label} 바꾸기`,
        onclick: async () => { const url = await pickImage(`${f.label} 바꾸기`, "image"); if (url) { v[f.key] = url; draw(); } } },
      v[f.key] && !/youtu|\.mp4|\.webm|drive\.google/i.test(v[f.key]) ? media(v[f.key]) : h("div", { class: "media" }, h("span", { class: "muted" }, v[f.key] ? "영상(아래 주소)" : "이미지 없음 · 눌러서 올리기")));
      return h("div", { class: "site-field" }, h("b", {}, f.label), pickBtn, h("span", { class: "muted" }, "이미지를 누르면 파일을 고르거나 끌어다 놓을 수 있습니다."));
    }
    if (f.type === "switch") return h("div", { class: "row site-field" }, h("b", {}, f.label), toggleSwitch(v[f.key], f.label, (next) => { v[f.key] = next; draw(); }));
    const input = f.type === "text"
      ? h("textarea", { rows: f.rows ?? 3, value: v[f.key] ?? "", style: "width:100%", "aria-label": f.label, oninput: (e) => { v[f.key] = e.target.value; } })
      : h("input", { value: v[f.key] ?? "", style: "width:100%", "aria-label": f.label, placeholder: f.placeholder ?? "", oninput: (e) => { v[f.key] = f.type === "video" ? e.target.value.trim() : e.target.value; } });
    return h("label", { class: "site-field", style: "display:block" }, h("b", {}, f.label), input, f.hint ? h("span", { class: "muted" }, f.hint) : null);
  }));
  draw();
  const ok = h("button", { type: "button", class: "btn primary" }, "확인");
  const pop = modal(title, h("div", { class: "modal-body" }, h("div", { class: "modal-main" }, body)), { actions: [ok] });
  pop.dlg.classList.add("modal-fit", small ? "modal-small" : "modal-mid");
  ok.onclick = () => { onOk(v); pop.close(); };
}

// 메인·로딩: 항목 카드(이미지·문구·사용) + [수정] 팝업, [빼기], [+ 항목]. 순서는 상관없음. 오른쪽은 고른 항목 미리보기.
function listEditor(items, { url, text, textLabel, kind, video = false, tracked }) {
  let sel = 0;
  const listEl = h("div", { class: "site-cards" });
  const prev = h("div");
  const showPrev = () => prev.replaceChildren(...(items[sel] ? [media(items[sel][url]), h("p", { style: "white-space:pre-wrap" }, items[sel][text] || "")] : [empty("항목이 없습니다")]));
  const fields = [
    { key: url, label: video ? "이미지" : kind, type: "image" },
    ...(video ? [{ key: url, label: "또는 영상 주소", type: "video", placeholder: "유튜브·mp4 주소(영상일 때만)", hint: "이미지를 올리면 이 칸은 비워 두세요." }] : []),
    { key: text, label: textLabel, type: "text", rows: 3 },
    { key: "is_active", label: "사용", type: "switch" },
  ];
  const edit = (i, isNew = false) => editPopup(`${kind} ${isNew ? "추가" : `${i + 1} 수정`}`, fields, items[i], (x) => {
    Object.assign(items[i], x);
    sel = i; drawList(); showPrev(); check();
  });
  const drawList = () => {
    listEl.replaceChildren(...items.map((it, i) => h("div", { class: `step site-card${i === sel ? " on" : ""}`, onclick: () => { if (sel !== i) { sel = i; drawList(); showPrev(); } } },
      h("div", { class: "row" }, h("b", {}, `${kind} ${i + 1}`), it.is_active ? pill("사용") : pill("안 씀", "neutral")),
      it[url] ? media(it[url]) : h("div", { class: "media" }, h("span", { class: "muted" }, "이미지 없음")),
      h("p", { class: "muted", style: "white-space:pre-wrap;margin:6px 0" }, it[text] || "—"),
      h("div", { class: "actions" },
        h("button", { type: "button", class: "btn primary small", onclick: (e) => { e.stopPropagation(); edit(i); } }, "수정"),
        h("button", { type: "button", class: "btn danger small", onclick: (e) => { e.stopPropagation(); items.splice(i, 1); sel = Math.max(0, Math.min(sel, items.length - 1)); drawList(); showPrev(); } }, "빼기")))));
  };
  drawList();
  showPrev();
  tracked(items, () => { sel = Math.min(sel, Math.max(0, items.length - 1)); drawList(); showPrev(); });
  return [h("div", { class: "two" },
    box(`${kind} ${items.length}개`, note("여러 개면 홈페이지가 돌아가며 보여 줍니다. 카드를 누르면 오른쪽에 미리보기, [수정]으로 고칩니다."), listEl,
      h("div", { class: "actions", style: "margin-top:10px" }, h("button", { type: "button", class: "btn", onclick: () => {
        items.push({ [url]: "", [text]: "", is_active: true });
        sel = items.length - 1; drawList(); showPrev();
        edit(items.length - 1, true);
      } }, "+ 항목"))),
    box("미리보기", prev))];
}

// 로드맵(2026-12-07): Main color A(제목·'실무 맞춤형' 알약·막대 끝), Main color B('기초부터 취업까지' 알약·막대 시작), 오른쪽 위 로고.
// 저장 = comsw_v4_save_site('roadmap'), 홈페이지 roadmap(_tablet).html이 '로드맵 설정' 시트·메인 페이지 J열에서 읽음.
const ROADMAP_A = "#3D67B7", ROADMAP_B = "#FFE684";
function roadmapEditor(settings, trackTab) {
  const val = (k) => settings.find((x) => x.key === k)?.value || "";
  const base = { color_a: val("roadmap_color_a") || ROADMAP_A, color_b: val("roadmap_color_b") || ROADMAP_B, logo_url: val("roadmap_logo_url") };
  const f = clone(base);
  const prev = h("div");
  const msg = h("div");
  const drawPrev = () => {
    const pillCss = "display:block;border-radius:999px;padding:4px 18px;font-size:12px;font-weight:700;text-align:center;white-space:nowrap";
    prev.replaceChildren(h("div", { class: "roadmap-preview", style: "background:#fff;border:1px solid var(--line);border-radius:8px;padding:16px" },
      h("div", { style: "display:flex;align-items:center;gap:14px;flex-wrap:nowrap" },
        h("b", { style: `color:${f.color_a};font-size:26px;font-weight:900;letter-spacing:-0.5px;white-space:nowrap` }, "CURRICULUM ROAD MAP"),
        h("div", { style: "display:grid;gap:5px" },
          h("span", { style: `${pillCss};background:${f.color_a};color:#fff` }, "실무 맞춤형 교육 과정"),
          h("span", { style: `${pillCss};background:${f.color_b};color:#2A2A2A` }, "기초부터 취업까지")),
        f.logo_url ? h("img", { src: f.logo_url, alt: "로고", style: "max-height:34px;max-width:180px;margin-left:auto;flex-shrink:0" }) : h("span", { class: "muted", style: "margin-left:auto" }, "로고 없음")),
      h("div", { style: "display:flex;align-items:center;margin-top:18px" },
        h("span", { style: `border:2px solid ${f.color_a};border-radius:999px;padding:4px 16px;font-weight:700;background:#fff;white-space:nowrap;position:relative;z-index:1` }, "아트웍학과"),
        h("div", { style: `flex:1;height:18px;margin-left:-6px;border-radius:0 9px 9px 0;background:linear-gradient(90deg, ${f.color_b} 0%, ${f.color_a} 100%);display:flex;justify-content:space-around;align-items:center;color:#fff;font-size:10px` },
          ..."▶▶▶▶▶".split("").map((x) => h("span", {}, x))))));
  };
  const changed = () => { drawPrev(); check(); };
  // 색: 네모를 누르면 브라우저 색 고르기 작은 창이 바로 뜸. 옆 칸에 #RRGGBB를 쳐도 됨.
  const colorField = (key, label, desc) => {
    const hex = h("input", { value: f[key], style: "width:100px", "aria-label": `${label} 값`, placeholder: "#RRGGBB",
      oninput: (e) => { const x = e.target.value.trim(); if (/^#[0-9a-f]{6}$/i.test(x)) { f[key] = x.toUpperCase(); pick.value = x; changed(); } } });
    const pick = h("input", { type: "color", class: "color-swatch", value: f[key], "aria-label": label, title: `${label} 고르기`,
      oninput: (e) => { f[key] = e.target.value.toUpperCase(); hex.value = f[key]; changed(); } });
    return { el: h("div", { class: "site-field" }, h("b", {}, label), h("div", { class: "row", style: "justify-content:flex-start;gap:8px" }, pick, hex), h("span", { class: "muted" }, desc)),
      set: () => { pick.value = f[key]; hex.value = f[key]; } };
  };
  const ca = colorField("color_a", "Main color A", "'CURRICULUM ROAD MAP' 글자, '실무 맞춤형 교육 과정' 알약, 학과 테두리, 로드맵 막대 오른쪽 끝, 대면 수업 과목 글자");
  const cb = colorField("color_b", "Main color B", "'기초부터 취업까지' 알약, 로드맵 막대 시작(왼쪽)");
  // 로고: 이미지 칸에 바로 끌어다 놓거나 [파일 첨부]
  const logoBox = h("div", { class: "media logo-drop" });
  const drawLogo = () => logoBox.replaceChildren(f.logo_url ? h("img", { src: f.logo_url, alt: "로드맵 로고" }) : h("span", { class: "muted" }, "이미지 없음"),
    h("span", { class: "logo-drop-hint" }, "여기로 이미지를 끌어다 놓으세요"));
  const file = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp", hidden: true, "aria-label": "로고 이미지 파일 고르기" });
  const attach = h("button", { type: "button", class: "btn small", onclick: () => file.click() }, "파일 첨부");
  const uploadLogo = (fl) => fl && busy(attach, msg, async () => {
    const { url } = await data.upload(fl, "image");
    f.logo_url = url; drawLogo(); changed();
  });
  file.onchange = () => { uploadLogo(file.files[0]); file.value = ""; };
  logoBox.ondragover = (e) => { e.preventDefault(); logoBox.classList.add("over"); };
  logoBox.ondragleave = () => logoBox.classList.remove("over");
  logoBox.ondrop = (e) => { e.preventDefault(); logoBox.classList.remove("over"); uploadLogo(e.dataTransfer?.files?.[0]); };
  drawLogo();
  drawPrev();
  trackTab("roadmap", "로드맵", base, () => f, (x) => { Object.assign(f, x); ca.set(); cb.set(); drawLogo(); drawPrev(); }, (x) => x);
  const left = h("div", {}, h("h3", { style: "margin:0" }, "로드맵 꾸미기"), msg, ca.el, cb.el,
    h("div", { class: "site-field" }, h("div", { class: "row", style: "justify-content:flex-start;gap:10px" }, h("b", {}, "로고 이미지"), attach, h("span", { class: "muted" }, "PNG·JPG·WEBP")), logoBox, file),
    note("바꾸면 오른쪽 미리보기에 바로 보이고, 오른쪽 아래 창에서 [사이트 적용]하면 PC·태블릿 로드맵에 같이 반영됩니다. 막대 중간 색은 B에서 A로 자연스럽게 바뀝니다."));
  return [h("div", { class: "two roadmap-two" }, box(null, left), box("미리보기", prev))];
}

// 하단 메뉴: 홈페이지처럼 [왼쪽 메뉴들] ● [오른쪽 메뉴들], 끌어서 좌우·순서(놓을 자리 경계에 점선), 이름은 [수정] 팝업
function menuEditor(menus, trackTab, reload) {
  // 상태 = 좌우 순서대로 [{id, label, side, sort_order}] (양쪽 모두 왼쪽→오른쪽이 순서 0, 1, 2…)
  const norm = (arr) => ["left", "right"].flatMap((side) => arr.filter((m) => m.side === side).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((m, i) => ({ id: m.id, label: m.label ?? "", side, sort_order: i, is_active: m.is_active !== false })));
  const base = norm(menus);
  const items = clone(base).map((m) => ({ ...m, name: menus.find((x) => x.id === m.id)?.name }));
  const side = (s) => items.filter((m) => m.side === s).sort((a, b) => a.sort_order - b.sort_order);
  let dragId = null;
  const bar = h("div", { class: "menu-bar" });
  const clearMarks = () => bar.querySelectorAll(".drop-before,.drop-after").forEach((x) => x.classList.remove("drop-before", "drop-after"));
  // id를 s쪽 at번째 자리로
  const place = (id, s, at) => {
    const m = items.find((x) => x.id === id);
    const target = side(s).filter((x) => x !== m);
    target.splice(Math.max(0, Math.min(at, target.length)), 0, m);
    const from = m.side;
    m.side = s;
    target.forEach((x, i) => { x.sort_order = i; });
    if (from !== s) side(from).forEach((x, i) => { x.sort_order = i; });
    drawBar(); check();
  };
  const rename = (m) => editPopup(`'${m.name}' 메뉴 이름 수정`, [{ key: "label", label: "보이는 이름", type: "line", placeholder: m.name, hint: `비우면 원래 이름(${m.name})이 보입니다. 누르면 가는 페이지는 그대로입니다.` }], m, (x) => { m.label = x.label; drawBar(); check(); }, { small: true });
  const chip = (m, s, i) => {
    const el = h("div", {
      class: `menu-chip${m.is_active === false ? " off" : ""}`, draggable: "true", title: `이동: ${m.name}${m.is_active === false ? " · 꺼진 메뉴" : ""} · 끌어서 옮기기`,
      ondragstart: (e) => { dragId = m.id; el.classList.add("dragging"); e.dataTransfer?.setData("text/plain", m.id); },
      ondragend: () => { dragId = null; el.classList.remove("dragging"); clearMarks(); },
      ondragover: (e) => {
        if (!dragId) return;
        e.preventDefault(); e.stopPropagation();
        const r = el.getBoundingClientRect();
        clearMarks();
        el.classList.add(e.clientX > r.left + r.width / 2 ? "drop-after" : "drop-before");
      },
      ondrop: (e) => {
        e.preventDefault(); e.stopPropagation();
        if (!dragId) return;
        const at = i + (el.classList.contains("drop-after") ? 1 : 0);
        const fromSame = items.find((x) => x.id === dragId).side === s && side(s).findIndex((x) => x.id === dragId) < at;
        const id = dragId; dragId = null;
        place(id, s, fromSame ? at - 1 : at);
      },
    },
    h("span", { class: "drag-handle", "aria-hidden": "true" }, "⠿"), h("b", {}, m.label || m.name),
    // 켜기·끄기: 끄면 홈페이지에서 숨김(회색 글자)
    toggleSwitch(m.is_active !== false, `${m.label || m.name} 메뉴 홈페이지에 보이기`, (next) => { m.is_active = next; drawBar(); check(); }),
    h("button", { type: "button", class: "btn small", onclick: () => rename(m) }, "수정"));
    return el;
  };
  const zone = (s) => h("div", {
    class: `menu-zone ${s}`, "aria-label": s === "left" ? "왼쪽 메뉴" : "오른쪽 메뉴",
    ondragover: (e) => { if (dragId) e.preventDefault(); },
    ondrop: (e) => { e.preventDefault(); if (!dragId) return; const id = dragId; dragId = null; place(id, s, side(s).length); },
  }, side(s).length ? side(s).map((m, i) => chip(m, s, i)) : h("span", { class: "muted" }, "여기로 끌어 놓기"));
  const drawBar = () => bar.replaceChildren(
    h("div", {}, h("h4", {}, "왼쪽"), zone("left")),
    h("div", { class: "menu-center", "aria-hidden": "true" }, "●"),
    h("div", {}, h("h4", {}, "오른쪽"), zone("right")));
  drawBar();
  // 메뉴는 켜기·끄기까지 저장하는 전용 함수로(comsw_v4_save_menus)
  track({
    id: "site:menu", slot: "site", title: "하단 메뉴", baseline: base,
    read: () => norm(items).map((m) => ({ ...m, label: m.label.trim() })),
    write: (x) => { for (const m of x) Object.assign(items.find((y) => y.id === m.id) ?? {}, m); drawBar(); },
    apply: (x) => data.call("comsw_v4_save_menus", { p_items: x }),
    onApplied: reload,
  });
  return box("하단 메뉴 배치", note("홈페이지와 같은 모양입니다(가운데 ● = 메뉴 버튼). 메뉴를 끌어서 왼쪽·오른쪽과 순서를 바꾸고, 스위치를 끄면 홈페이지에서 숨깁니다(회색 글자). 이름은 [수정]으로 고칩니다. 누르면 가는 페이지는 그대로입니다."), bar);
}
