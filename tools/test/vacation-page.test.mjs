// 홈페이지 방학 특강(PC·태블릿, 2026-12-10): 과목 이름 '(방학)' 숨김, 알약을 누르면 로드맵 과목 팝업(한 화면 4단계, 썸네일 크게 보기)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const ROOT = new URL("../../", import.meta.url);
for (const page of ["vacation.html", "vacation_tablet.html"]) {
  test(`${page}: 떨어진 강사 줄도 과목·강사별로 모아 한 화면 4단계, 이름에 '(방학)' 없음`, async () => {
    const html = readFileSync(new URL(page, ROOT), "utf8").replaceAll("\r\n", "\n");
    assert.ok(html.includes('<script src="./assets/js/subject-popup.js?v=11"></script>'));
    assert.ok(html.includes("escapeHtml(vacName(name))"), "알약 글자는 '(방학)' 뺀 이름, data-name은 그대로");
    const pick = (name) => html.match(new RegExp(`    (?:async )?function ${name}\\([\\s\\S]*?\\n    }\\n`))[0];
    const line = (name) => html.match(new RegExp(`    function ${name}\\(.*\\n`))[0];
    const dom = new JSDOM(`<!doctype html><body><div class="vacation-pill" data-name="파이썬(방학)"></div><div class="vacation-pill" data-name="캐드1(방학)"></div></body>`, { runScripts: "outside-only" });
    const w = dom.window;
    w.eval(readFileSync(new URL("assets/js/subject-popup.js", ROOT), "utf8"));
    const row = (a, b, c, e, f = "") => ({ data: { values: [a, b, c, "", e, f] } });
    // 시트 줄 순서가 과목별로 붙어 있지 않음(예전엔 줄마다 한 장)
    const rows = [row("이세라", "파이썬(방학)", "2단계", "둘"), row("김강사", "캐드1(방학)", "1단계", "캐드"),
      row("이세라", "파이썬(방학)", "1단계", "하나", "https://x/1.png"), row("이세라", "파이썬(방학)", "4단계", "넷"), row("이세라", "파이썬(방학)", "3단계", "셋")];
    w.ComswSupabase = { fetchSheetRows: async () => rows };
    w.COMSW_SUPABASE_CONFIG = {};
    w.eval(`const _vacGetDataInfo = async () => ({ tabName: "2026 겨울" });
      const _vacGetRaw = (r) => r.data.values; const _vacNorm = (v) => String(v == null ? "" : v).trim();
      ${line("vacName")}${pick("openCurriculumPopup")} window.__open = openCurriculumPopup; window.__vacName = vacName;`);
    assert.equal(w.__vacName("캐드1(방학)"), "캐드1");
    await w.__open("파이썬(방학)");
    const slide = w.document.querySelector(".sp-slide.active");
    assert.equal(slide.querySelector(".sp-title").textContent, "파이썬");
    assert.deepEqual([...slide.querySelectorAll(".sp-label")].map((x) => x.textContent), ["1단계", "2단계", "3단계", "4단계"], "한 화면에 4단계, 단계 순");
    assert.match(slide.querySelector(".sp-head").textContent, /2026 겨울/);
    assert.equal(w.document.querySelectorAll(".sp-slide").length, 2, "‹ ›로 다른 과목(캐드1)");
    slide.querySelector(".sp-img").click();
    assert.ok(w.document.getElementById("sp-lightbox").classList.contains("visible"), "썸네일을 누르면 크게 보기");
    assert.equal(w.document.querySelector(".sp-lb-media img").getAttribute("src"), "https://x/1.png");
  });
}
