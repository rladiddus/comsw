// 커리큘럼 이미지 받기(2026-12-24): 지금 보는 커리큘럼만 받기, 없으면 버튼 끔, 팝업 제목·QR 주소
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const src = (f) => readFileSync(new URL(`../../assets/js/${f}`, import.meta.url), "utf8");
function page(url, body) {
  const dom = new JSDOM(`<!doctype html><body>${body}<div id="comsw-footer-menu"><button class="comsw-download-item"></button></div></body>`,
    { url, runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  w.setInterval = () => 0; // 0.5초 확인·저장 화면 기다리기는 돌리지 않음
  w.eval(src("curriculum-download.js"));
  return { w, D: w.ComswDownload, button: w.document.querySelector(".comsw-download-item") };
}
const BOX = (inner) => `<div id="instructor-curriculum-lightbox" class="visible"><div id="instructor-curriculum-box-content">${inner}</div></div>`;
const CARD = `<div class="img-box-mini" data-dept="AI학과" data-instructor="박현민" data-subject="AI베이직" data-week="1단계"></div>`;

test("강사 과목을 연 상태: 그 과목 커리큘럼, QR 주소는 같은 화면 + save=1(태블릿도 PC 주소)", () => {
  const { D, button } = page("https://x.test/comsw/Curriculum_full_tablet.html?view=instructors", BOX(CARD));
  const ctx = D.context();
  assert.equal(ctx.kind, "instructor");
  assert.equal(D.titleOf(ctx), "AI베이직 커리큘럼");
  assert.equal(D.fileNameOf(ctx), "박현민-AI베이직-커리큘럼.png");
  const link = new URL(D.linkFor(ctx));
  assert.equal(link.pathname, "/comsw/Curriculum_full.html");
  assert.deepEqual(Object.fromEntries(link.searchParams), { view: "instructors", dept: "AI학과", instructor: "박현민", subject: "AI베이직", save: "1" });
  assert.equal(button.disabled, false);
});

test("강사 소개·프로필만 연 상태, '준비 중입니다', 다른 페이지: 버튼 꺼짐", () => {
  for (const [url, body] of [
    ["https://x.test/Curriculum_full.html?view=instructors", ""],
    ["https://x.test/Curriculum_full.html?view=instructors", BOX(`<div class="curriculum-box-empty">준비 중입니다.</div>`)],
    ["https://x.test/Curriculum_full.html", `<div id="instructor-curriculum-lightbox"><div>${CARD}</div></div>`], // 닫힌 상자
    ["https://x.test/vacation.html", `<div id="sp-popup" class="visible"><div class="sp-slide active"><span class="sp-title">파이썬</span></div></div>`],
    ["https://x.test/seminar.html", ""],
  ]) {
    const { D, button } = page(url, body);
    assert.equal(D.context(), null, url + body);
    assert.equal(button.disabled, true);
  }
});

test("로드맵: 첫 화면 = 전체, 학과 = 표, 과목 = 공통 커리큘럼(불러오는 중에는 꺼짐)", () => {
  const rows = `<div id="dept-rows"><div class="dept-row"></div></div><div id="loading-overlay"></div>`;
  const of = (body, dept) => {
    const p = page("https://x.test/roadmap.html", rows + body);
    if (dept) p.w.document.body.dataset.dlDept = dept;
    return p;
  };
  let { D } = of("");
  assert.deepEqual([D.context().kind, D.titleOf(D.context()), D.fileNameOf(D.context())], ["roadmap", "커리큘럼 로드맵", "로드맵-커리큘럼.png"]);
  assert.equal(new URL(D.linkFor(D.context())).search, "?save=1");
  assert.equal(page("https://x.test/roadmap.html", `<div id="dept-rows"></div>`).D.context(), null, "로드맵이 그려지기 전");
  assert.equal(page("https://x.test/roadmap.html", `<div id="dept-rows"><div class="dept-row"></div></div><div id="loading-overlay" class="active"></div>`).D.context(), null, "로딩 화면이 덮고 있을 때");

  const table = `<div id="curriculum-popup" class="visible"><div class="curriculum-popup-panel"><div id="curriculum-popup-title">ART WORK CURRICULUM</div>`;
  ({ D } = of(table + `<div class="roadmap-curriculum-table"></div></div></div>`, "아트웍학과"));
  assert.deepEqual([D.context().kind, D.titleOf(D.context())], ["dept", "아트웍학과 커리큘럼"]);
  assert.equal(new URL(D.linkFor(D.context())).searchParams.get("dept"), "아트웍학과");
  assert.equal(of(table + `</div></div>`, "아트웍학과").D.context(), null, "표를 불러오는 중");

  const sp = (inner) => `<div id="sp-popup" class="visible">${inner}</div>`;
  ({ D } = of(sp(`<div class="sp-slide"><span class="sp-title">AI베이직</span></div><div class="sp-slide active"><span class="sp-title">AI콘텐츠제작</span></div>`), "아트웍학과"));
  assert.deepEqual([D.context().kind, D.titleOf(D.context())], ["subject", "AI콘텐츠제작 커리큘럼"], "지금 보이는 화면의 과목");
  assert.deepEqual(Object.fromEntries(new URL(D.linkFor(D.context())).searchParams), { dept: "아트웍학과", subject: "AI콘텐츠제작", save: "1" });
  assert.equal(of(sp(`<div class="sp-msg">불러오는 중</div>`)).D.context(), null);
});

test("버튼 → 팝업: 제목 + QR 자리 + [이미지 다운로드], 받을 것이 없으면 안 뜸", () => {
  const { w, D } = page("https://x.test/Curriculum_full.html?view=instructors", BOX(CARD));
  D.open();
  const pop = w.document.getElementById("comsw-dl");
  assert.equal(pop.querySelector(".dl-title").textContent, "AI베이직 커리큘럼");
  assert.ok(pop.querySelector(".dl-qr"));
  assert.equal(pop.querySelector(".dl-btn").textContent, "이미지 다운로드");
  assert.equal(pop.getAttribute("data-html2canvas-ignore"), "true", "팝업은 이미지에 안 들어감");
  pop.querySelector(".dl-close").click();
  assert.equal(w.document.getElementById("comsw-dl"), null);
  const none = page("https://x.test/seminar.html", "");
  none.D.open();
  assert.equal(none.w.document.getElementById("comsw-dl"), null);
});

test("하단 메뉴(PC·태블릿): 버튼은 커리큘럼 받기 팝업을 열고, 학과 전체 슬라이드 내보내기는 없음", () => {
  for (const f of ["footer-menu.js", "footer-menu-tablet.js"]) {
    const code = src(f);
    assert.ok(code.includes("./assets/js/curriculum-download.js"), f);
    assert.ok(code.includes("window.ComswDownload.open()"), f);
    assert.ok(code.includes("capture: captureCanvas, pageSetup: getCaptureSetup"), f);
    assert.ok(!code.includes("createCurriculumFullExport"), f);
  }
});
