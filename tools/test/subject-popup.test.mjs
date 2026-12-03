// 로드맵 과목 블록 팝업(assets/js/subject-popup.js): 블록 이름 → 과목 펼치기, 학과의 단계 모으기, 로드맵 PC·태블릿에 연결
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const ROOT = new URL("../../", import.meta.url);
const { window } = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
window.eval(readFileSync(new URL("assets/js/subject-popup.js", ROOT), "utf8"));
const { resolve, subjectsOf } = window.ComswSubjectPopup;

const row = (dept, name, step, text, img = "") => Object.assign(Array(26).fill(""), { 1: dept, 2: name, 3: step, 5: text, 7: img });
const rows = [
  row("아트웍, CG", "디지털 드로잉 1~2", "1단계", "선 연습"), row("아트웍, CG", "디지털 드로잉 3~4", "1단계", "골격"),
  row("아트웍", "디지털 드로잉 7~12", "1단계", "컨셉"), row("아트웍", "AI웹툰1", "1단계", "기획"), row("아트웍", "AI웹툰2", "1단계", "콘티"),
  row("아트웍", "AI웹툰10", "1단계", "범위 밖"), row("시각편집", "AI포토샵", "1단계", "합성"), row("아트웍", "AI포토샵", "1단계", "합성"),
  row("아트웍", "AI일러스트", "1단계", "벡터"), row("아트웍", "단계 없음", "", "내용만"),
];

test("학과의 과목별 단계: B열에 학과가 든 줄만, 단계 없는 줄은 뺌", () => {
  const list = subjectsOf("아트웍학과", rows);
  assert.deepEqual([...list.map((s) => s.name)], ["디지털 드로잉 1~2", "디지털 드로잉 3~4", "디지털 드로잉 7~12", "AI웹툰1", "AI웹툰2", "AI웹툰10", "AI포토샵", "AI일러스트"]);
  assert.deepEqual([...list.find((s) => s.name === "AI포토샵").weeks.map((w) => w.content)], ["합성"], "다른 학과 줄은 안 섞임");
});

test("블록 이름 → 과목: 정확히 같은 이름, 합친 범위(1~4·1~6)는 그 안의 과목, 여러 과목 묶음", () => {
  const list = subjectsOf("아트웍학과", rows);
  const names = (label) => [...resolve(label, list).map((s) => s.name)]; // 다른 창(jsdom)의 배열이라 펼쳐서 비교
  assert.deepEqual(names("디지털 드로잉 1~4"), ["디지털 드로잉 1~2", "디지털 드로잉 3~4"]);
  assert.deepEqual(names("디지털 드로잉 7~12"), ["디지털 드로잉 7~12"], "정확히 같은 이름이 먼저");
  assert.deepEqual(names("AI웹툰 1~6"), ["AI웹툰1", "AI웹툰2"], "범위 밖(10)은 뺌");
  assert.deepEqual(names("AI포토샵\nAI일러스트"), ["AI포토샵", "AI일러스트"]);
  assert.deepEqual(names("AI포토샵, AI일러스트"), ["AI포토샵", "AI일러스트"]);
  assert.deepEqual(names("없는 과목"), []);
});

test("팝업: 과목마다 슬라이드(4단계 넘으면 3개씩), 이미지를 누르면 크게 보기, Esc로 닫기", () => {
  const many = [1, 2, 3, 4, 5].map((n) => row("아트웍", "AI웹툰1", `${n}단계`, `내용${n}`, `https://img/${n}.png`));
  window.ComswSubjectPopup.open({ deptName: "아트웍학과", engName: "ART WORK", label: "AI웹툰 1~6", rows: [...many, row("아트웍", "AI웹툰2", "1단계", "콘티")] });
  const doc = window.document;
  assert.match(doc.head.textContent, /sp-lb-media\.is-img\{[^}]*overflow:visible/, "확대된 이미지를 원래 이미지 영역에서 자르지 않음");
  assert.equal(doc.querySelectorAll(".sp-slide").length, 3, "AI웹툰1 5단계 → 2장, AI웹툰2 → 1장");
  assert.deepEqual([...doc.querySelectorAll(".sp-badge")].map((b) => b.textContent), ["1 / 2", "2 / 2"]);
  doc.querySelectorAll(".sp-img")[4].click();
  assert.ok(doc.getElementById("sp-lightbox").classList.contains("visible"));
  assert.equal(doc.querySelector(".sp-lb-week").textContent, "5단계");
  // 확대·축소·끌어 옮기기
  const media = doc.querySelector(".sp-lb-media"), img = media.querySelector("img");
  assert.ok(media.classList.contains("is-img") && !media.classList.contains("zoomed"));
  media.dispatchEvent(new window.WheelEvent("wheel", { deltaY: -100, cancelable: true }));
  assert.match(img.style.transform, /scale\(1\.15\)/, "휠 위로 = 확대");
  assert.ok(media.classList.contains("zoomed"));
  const ptr = (type, id, x, y) => { const ev = new window.MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }); Object.defineProperty(ev, "pointerId", { value: id }); img.dispatchEvent(ev); };
  ptr("pointerdown", 1, 10, 10); ptr("pointermove", 1, 40, 30); ptr("pointerup", 1, 40, 30);
  assert.match(img.style.transform, /translate\(30px, ?20px\)/, "끌면 따라 옮겨짐");
  doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "0" }));
  assert.match(img.style.transform, /translate\(0px, ?0px\) scale\(1\)/, "0 = 원래 크기");
  // 두 손가락: 사이가 100 → 200으로 벌어지면 2배, 다시 오므리면 원래 크기
  ptr("pointerdown", 1, 0, 0); ptr("pointerdown", 2, 100, 0);
  ptr("pointermove", 2, 200, 0);
  assert.match(img.style.transform, /scale\(2\)/, "두 손가락 벌리기 = 확대");
  ptr("pointermove", 2, 50, 0);
  assert.match(img.style.transform, /translate\(0px, ?0px\) scale\(1\)/, "오므리면 원래 크기 아래로는 안 줄어듦");
  ptr("pointerup", 2, 50, 0); ptr("pointerup", 1, 0, 0);
  [...doc.querySelectorAll("#sp-lightbox .sp-zoom button")].find((x) => x.textContent === "＋").click();
  assert.match(img.style.transform, /scale\(1\.25\)/);
  doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowLeft" }));
  assert.match(doc.querySelector(".sp-lb-media img").style.transform, /scale\(1\)/, "다른 이미지로 가면 원래 크기");
  doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
  assert.ok(!doc.getElementById("sp-lightbox").classList.contains("visible"));
  doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
  assert.ok(!doc.getElementById("sp-popup").classList.contains("visible"));
});

test("카드 이미지: 관리 화면에서 고른 영역('#crop=')만 보이고, 영역 없는 이미지는 전체, 크게 보기는 원본", () => {
  window.ComswSubjectPopup.open({ deptName: "아트웍학과", label: "AI웹툰2", rows: [
    row("아트웍", "AI웹툰2", "1단계", "콘티", "https://img/a.png#crop=0.25,0.1,0.5,0.4"), row("아트웍", "AI웹툰2", "2단계", "스케치", "https://img/b.png")] });
  const doc = window.document;
  const [a, b] = [...doc.querySelectorAll(".sp-slide.active .sp-img img")];
  assert.equal(a.style.position, "absolute");
  assert.deepEqual([a.style.width, a.style.height, a.style.left, a.style.top], ["200%", "250%", "-50%", "-25%"]);
  assert.equal(b.getAttribute("style"), null, "영역 없으면 그대로(전체 보이기)");
  a.parentElement.click();
  assert.equal(doc.querySelector(".sp-lb-media img").getAttribute("style").includes("position"), false, "크게 보기는 원본");
  doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
  doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
});

for (const page of ["roadmap.html", "roadmap_tablet.html"]) {
  test(`${page}: 과목 블록을 누르면 과목 팝업`, () => {
    const html = readFileSync(new URL(page, ROOT), "utf8");
    assert.match(html, /<script src="\.\/assets\/js\/subject-popup\.js\?v=\d+"><\/script>/);
    assert.match(html, /openSubjectCurriculum\(dept\.deptName, dept\.engName \|\| '', dept\.subjects\.map\(function\(x\) \{ return x\.name; \}\), s\)/);
    assert.match(html, /box\.addEventListener\('click', openThis\);/);
    assert.match(html, /subject-popup\.js\?v=10/);
  });
}

test("팝업: 학과 전체 과목을 이어 붙이고 누른 과목 화면부터, ‹ › 버튼·좌우 방향키로 오감, 끝에서는 버튼이 꺼짐", () => {
  const r = (name) => [1, 2, 3, 4].map((k) => row("시각편집", name, `${k}단계`, `${name}${k}`));
  const data = [...r("AI베이직"), ...r("AI포토샵"), ...r("AI일러스트"), ...r("시각편집 포트폴리오")];
  window.ComswSubjectPopup.open({ deptName: "시각편집학과", engName: "VISUAL", labels: ["AI베이직", "AI포토샵\nAI일러스트", "시각편집 포트폴리오"], index: 1, rows: data });
  const doc = window.document;
  const now = () => doc.querySelector(".sp-slide.active .sp-title").textContent;
  assert.deepEqual([...doc.querySelectorAll(".sp-title")].map((t) => t.textContent), ["AI베이직", "AI포토샵", "AI일러스트", "시각편집 포트폴리오"]);
  assert.equal(now(), "AI포토샵", "누른 과목부터");
  doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowLeft" }));
  assert.equal(now(), "AI베이직");
  assert.ok(doc.querySelector(".sp-nav.prev").disabled, "맨 앞에서는 ‹ 꺼짐");
  for (let i = 0; i < 3; i++) doc.querySelector(".sp-nav.next").click();
  assert.equal(now(), "시각편집 포트폴리오");
  assert.ok(doc.querySelector(".sp-nav.next").disabled, "맨 끝에서는 › 꺼짐");
  window.ComswSubjectPopup.close();
});

test("선수강 과목: 설정된 과목만 제목 아래 선·제목·과목명, 과목명을 누르면 그 과목 화면으로", () => {
  const r = (name, pre = "") => Object.assign(row("시각편집", name, "1단계", name), { 26: pre });
  window.ComswSubjectPopup.open({ deptName: "시각편집학과", engName: "VISUAL EDITING", labels: ["AI베이직", "AI콘텐츠제작", "AI포토샵"], index: 2,
    rows: [r("AI베이직"), r("AI콘텐츠제작"), r("AI포토샵", "AI베이직\nAI콘텐츠제작\n없는과목")] });
  const doc = window.document;
  const slides = [...doc.querySelectorAll(".sp-slide")];
  assert.equal(slides[0].querySelector(".sp-pre"), null, "선수강 없으면 선·글자 모두 없음");
  const box = slides[2].querySelector(".sp-pre");
  assert.equal(box.querySelector(".sp-pre-h").textContent, "선수강 과목");
  assert.deepEqual([...box.querySelectorAll(".sp-pre-item")].map((x) => [x.tagName, x.textContent]),
    [["BUTTON", "AI베이직"], ["BUTTON", "AI콘텐츠제작"], ["SPAN", "없는과목"]], "이 학과에 없는 과목은 글자만");
  assert.match(doc.head.textContent, /\.sp-pre-h\{font-weight:800/);
  assert.match(doc.head.textContent, /\.sp-pre-item:hover[^{]*\{color:#ff512f\}/);
  assert.ok(slides[2].classList.contains("active"));
  box.querySelectorAll("button")[1].click();
  assert.ok(slides[1].classList.contains("active"), "AI콘텐츠제작 화면으로");
  window.ComswSubjectPopup.close();
});
