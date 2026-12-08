import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const src = f => readFileSync(new URL(`../../assets/js/${f}`, import.meta.url), "utf8");

// 공개 사이트 스크립트(클래식)를 가짜 fetch가 있는 창에서 실행한다.
// '적용' 번호 확인(comsw_site_version)은 calls에 넣지 않고 versionCalls로 센다.
function site({ page = "index.html", reply = () => [], scripts = ["supabase-client.js"], token, session, version = 7 } = {}) {
  const { window } = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: `https://x.github.io/comsw/${page}` });
  if (token) window.localStorage.setItem("comsw_preview_token", token);
  if (session) window.sessionStorage.setItem("comsw_preview", "1");
  const calls = [];
  const state = { version, versionCalls: 0 };
  window.COMSW_SUPABASE_CONFIG = { url: "https://db.example", anonKey: "anon", sources: { main: "main" }, sheets: { main: "메인 페이지" } };
  window.fetch = async (url, opts = {}) => {
    const body = opts.body ? JSON.parse(opts.body) : null;
    if (url.endsWith("comsw_site_version")) {
      state.versionCalls++;
      if (state.version instanceof Error) return { ok: false, status: 404, text: async () => "없음" };
      return { ok: true, json: async () => state.version };
    }
    calls.push({ url, method: opts.method, body, auth: opts.headers?.Authorization });
    const out = reply(url, body);
    if (out instanceof Error) return { ok: false, status: 401, text: async () => out.message };
    return { ok: true, json: async () => out };
  };
  for (const s of scripts) window.eval(src(s));
  return { window, calls, state };
}
const row = (n, values) => ({ source_id: "main", sheet_name: "x", row_number: n, data: { values } });
const tick = () => new Promise(r => setTimeout(r, 20));

test("fetchSheetRows는 comsw_site_rows RPC를 부른다", async () => {
  const { window, calls } = site({ reply: () => [row(2, ["a"])] });
  const rows = await window.ComswSupabase.fetchSheetRows("로드맵");
  assert.equal(rows.length, 1);
  assert.equal(calls[0].url, "https://db.example/rest/v1/rpc/comsw_site_rows");
  assert.equal(calls[0].method, "POST");
  assert.deepEqual(calls[0].body, { p_source: "main", p_sheet: "로드맵" });
  await window.ComswSupabase.fetchSheetRows("로드맵");
  assert.equal(calls.length, 1, "같은 시트는 캐시");
});

test("전체수업 시트: 대표 이미지(H)가 빈 단계만 이미지 후보 중 하나를 넣는다", async () => {
  const v = Array(25).fill("");
  v[24] = "cand-a\ncand-b";
  const plain = Array(25).fill(""); plain[7] = "img2";
  const chosen = Array(25).fill(""); chosen[7] = "img1"; chosen[24] = "cand-a\ncand-b";
  const { window } = site({ reply: () => [row(2, v), row(3, plain), row(4, chosen)] });
  window.ComswSupabase._random = () => 0.99;
  const rows = await window.ComswSupabase.fetchSheetRows("컴수원_전체수업");
  assert.equal(rows[0].data.values[7], "cand-b");
  assert.equal(rows[1].data.values[7], "img2", "후보가 없으면 그대로");
  assert.equal(rows[2].data.values[7], "img1", "학과 관리에서 정한 대표 이미지는 그대로");
});

test("특강 신청·신청 수 RPC", async () => {
  const { window, calls } = site({
    reply: url => url.endsWith("comsw_apply_seminar") ? { ok: true, applied: 3 } : [{ id: "sem-1", applied: 2 }],
  });
  assert.deepEqual({ ...(await window.ComswSupabase.applySeminar("sem-1", "이영희", "010-5555-6666")) }, { ok: true, applied: 3 });
  assert.deepEqual(calls[0].body, { p_id: "sem-1", p_name: "이영희", p_phone: "010-5555-6666" });
  assert.deepEqual({ ...(await window.ComswSupabase.fetchSeminarCounts()) }, { "sem-1": 2 });
  assert.equal(calls[1].url, "https://db.example/rest/v1/rpc/comsw_seminar_counts");
});

const MENU = [row(2, ["", "", "", "", "전체 수업", "true"]), row(3, ["", "", "", "", "특강/세미나", "false"])];
test("빈 결과(아직 '적용' 전)는 캐시하지 않고 경고한다", async () => {
  const { window, calls } = site({ reply: () => [] });
  const warns = [];
  window.console.warn = (...a) => warns.push(a.join(" "));
  await window.ComswSupabase.fetchSheetRows("로드맵");
  await window.ComswSupabase.fetchSheetRows("로드맵");
  assert.equal(calls.length, 2);
  assert.match(warns[0], /로드맵/);
});

for (const [script, off, on, home] of [
  ["footer-menu.js", "seminar.html", "roadmap.html", "./index.html"],
  ["footer-menu-tablet.js", "seminar_tablet.html", "roadmap_tablet.html", "./index_tablet.html"],
]) {
  test(`${script}: 꺼진 페이지는 준비 중, 켜진 페이지·메뉴 밖 페이지는 그대로`, async () => {
    const scripts = ["supabase-client.js", script];
    const offSite = site({ page: off, reply: () => MENU, scripts });
    await tick();
    const overlay = offSite.window.document.getElementById("comsw-page-off");
    assert.ok(overlay, "덮개");
    assert.match(overlay.textContent, /준비 중입니다/);
    assert.equal(overlay.querySelector("a").getAttribute("href"), home);
    for (const page of [on, "index.html"]) {
      const s = site({ page, reply: () => MENU, scripts });
      await tick();
      assert.equal(s.window.document.getElementById("comsw-page-off"), null, page);
    }
  });
}

test("미리보기: ?preview=1 + 관리 화면이 남긴 토큰이면 적용 전 내용을 토큰으로 읽는다", async () => {
  const { window, calls } = site({ page: "roadmap.html?preview=1", token: "tok", reply: () => [row(2, ["a"])] });
  await window.ComswSupabase.fetchSheetRows("로드맵");
  assert.equal(calls[0].url, "https://db.example/rest/v1/rpc/comsw_preview_rows");
  assert.equal(calls[0].auth, "Bearer tok");
  assert.equal(window.ComswSupabase.isPreview, true);
  assert.equal(window.sessionStorage.getItem("comsw_preview"), "1", "같은 탭에서 다른 페이지로 가도 유지");
});

test("미리보기는 같은 탭에서 이어지고, 토큰이 없으면 일반 화면", async () => {
  const kept = site({ page: "item.html", token: "tok", session: true, reply: () => [row(2, ["a"])] });
  await kept.window.ComswSupabase.fetchSheetRows("로드맵");
  assert.match(kept.calls[0].url, /comsw_preview_rows$/);
  const plain = site({ page: "item.html?preview=1", reply: () => [row(2, ["a"])] });
  await plain.window.ComswSupabase.fetchSheetRows("로드맵");
  assert.match(plain.calls[0].url, /comsw_site_rows$/);
  assert.equal(plain.window.ComswSupabase.isPreview, false);
});

test("미리보기 토큰이 만료되면 적용된 내용으로 보여 주고 표시를 바꾼다", async () => {
  const { window, calls } = site({ page: "item.html?preview=1", token: "old",
    reply: url => url.endsWith("comsw_preview_rows") ? new Error("JWT expired") : [row(2, ["live"])] });
  const rows = await window.ComswSupabase.fetchSheetRows("로드맵");
  assert.equal(rows[0].data.values[0], "live");
  assert.match(calls[1].url, /comsw_site_rows$/);
  await tick();
  assert.match(window.document.getElementById("comsw-preview-badge").textContent, /다시 열어/);
});

test("미리보기 표시가 있고, 끝내기를 누르면 일반 화면으로", async () => {
  const { window } = site({ page: "item.html?preview=1", token: "tok" });
  await tick();
  const badge = window.document.getElementById("comsw-preview-badge");
  assert.match(badge.textContent, /미리보기/);
  badge.querySelector("button").click();
  assert.equal(window.sessionStorage.getItem("comsw_preview"), null);
});

test("미리보기에서는 특강 신청이 저장되지 않는다", async () => {
  const { window, calls } = site({ page: "seminar.html?preview=1", token: "tok" });
  const res = await window.ComswSupabase.applySeminar("sem-1", "이영희", "010-5555-6666");
  assert.equal(res.ok, false);
  assert.match(res.error, /미리보기/);
  assert.equal(calls.filter(c => c.url.endsWith("comsw_apply_seminar")).length, 0);
});

test("미리보기에서는 꺼진 페이지도 열린다", async () => {
  const { window } = site({ page: "seminar.html?preview=1", token: "tok", reply: () => MENU, scripts: ["supabase-client.js", "footer-menu.js"] });
  await tick();
  assert.equal(window.document.getElementById("comsw-page-off"), null);
});

test("같은 '적용' 번호면 새로 고침해도 저장된 내용을 쓰고, 번호가 바뀌면 다시 받는다", async () => {
  const { window, calls, state } = site({ reply: () => [row(2, ["a"])] });
  const reload = () => window.eval(src("supabase-client.js"));
  await window.ComswSupabase.fetchSheetRows("로드맵");
  await window.ComswSupabase.fetchSheetRows("메인 페이지");
  assert.equal(state.versionCalls, 1, "번호 확인은 페이지당 한 번");
  reload();
  const again = await window.ComswSupabase.fetchSheetRows("로드맵");
  assert.equal(again[0].data.values[0], "a");
  assert.equal(calls.length, 2, "새로 고침 뒤에는 저장된 내용");
  state.version = 8;
  reload();
  await window.ComswSupabase.fetchSheetRows("로드맵");
  assert.equal(calls.length, 3, "'적용'이 바뀌면 다시 받는다");
  assert.deepEqual(Object.keys(window.localStorage).filter(k => k.startsWith("comsw_rows::")), ["comsw_rows::8::main::로드맵"], "예전 번호는 지운다");
});

test("번호 확인이 실패하면 저장 없이 예전처럼 매번 읽는다", async () => {
  const { window, calls } = site({ version: new Error("x"), reply: () => [row(2, ["a"])] });
  await window.ComswSupabase.fetchSheetRows("로드맵");
  window.eval(src("supabase-client.js"));
  await window.ComswSupabase.fetchSheetRows("로드맵");
  assert.equal(calls.length, 2);
  assert.equal(Object.keys(window.localStorage).filter(k => k.startsWith("comsw_rows::")).length, 0);
});

test("미리보기는 저장된 내용을 쓰지 않는다", async () => {
  const { window, calls, state } = site({ page: "item.html?preview=1", token: "tok", reply: () => [row(2, ["a"])] });
  await window.ComswSupabase.fetchSheetRows("로드맵");
  assert.equal(state.versionCalls, 0);
  assert.match(calls[0].url, /comsw_preview_rows$/);
});

test("로딩 문구 폰트: 고른 폰트·크기(clamp 세 값)·두께를 적용하고, 없으면 기본으로 되돌린다", () => {
  const { window } = site();
  const textEl = window.document.createElement("span");
  window.applyLoadingFont(textEl, { fontFamily: "Great Vibes", fontSize: "1.25rem, 3.5vw, 3rem", fontWeight: "400" });
  assert.match(textEl.style.fontFamily, /Great Vibes/);
  assert.equal(textEl.style.fontSize, "clamp(1.25rem, 3.5vw, 3rem)");
  assert.equal(textEl.style.fontWeight, "400");
  assert.ok(window.document.querySelector('link[href*="Great+Vibes"]'), "폰트 파일을 불러온다");
  window.applyLoadingFont(textEl, null);
  assert.equal(textEl.style.fontFamily, "");
  assert.equal(textEl.style.fontSize, "");
});

test("하단 메뉴 순서: 0은 첫 번째(비었을 때만 맨 뒤), 다른 페이지 메뉴는 왼쪽들 → 오른쪽들", async () => {
  const menuRow = (name, side, order, on = "true") => ({ data: { values: ["", "", "", "", name, on, side, order, "", "", ""] } });
  const rows = [menuRow("특강/세미나", "오른쪽", "0"), menuRow("로드맵", "왼쪽", "0"), menuRow("수업별 준비물", "오른쪽", "2"), menuRow("강사님 커리큘럼", "왼쪽", "3"), menuRow("방학 특강", "오른쪽", "1", "false"), menuRow("순서 없음", "왼쪽", "")];
  for (const file of ["footer-menu.js", "footer-menu-tablet.js"]) {
    const code = src(file);
    assert.match(code, /=== "" \? 999 : \(Number\(vals\[7\]\) \|\| 0\)/, `${file}: 0을 999로 바꾸지 않음`);
    assert.match(code, /list\.sort\(function\(a, b\) \{ return \(a\.right - b\.right\) \|\| \(a\.order - b\.order\); \}\);/, `${file}: 왼쪽들 → 오른쪽들`);
  }
  for (const page of ["index.html", "index_tablet.html"]) {
    const html = readFileSync(new URL(`../../${page}`, import.meta.url), "utf8");
    assert.ok(!html.includes("Number(values[7]) || 999"), `${page}: 0을 999로 바꾸지 않음`);
  }
  // 메인 화면: 왼쪽은 큰 순서부터 넣고 row-reverse로 그려 화면에서는 왼→오 0,1,2… 가운데 버튼 쪽이 마지막
  const order = (v) => (String(v ?? "").trim() === "" ? 999 : (Number(v) || 0));
  const left = rows.filter((r) => r.data.values[6] === "왼쪽" && r.data.values[5] === "true").map((r) => ({ n: r.data.values[4], o: order(r.data.values[7]) }));
  const shown = left.sort((a, b) => b.o - a.o).map((x) => x.n).reverse(); // row-reverse
  assert.deepEqual(shown, ["로드맵", "강사님 커리큘럼", "순서 없음"], "로드맵(0)이 맨 왼쪽");
});

test("index_tablet.html: 태블릿 메인 시트에 사용 중인 항목이 있으면 그것, 없으면 기본 3장 + PC 첫 문구(2026-12-07)", async () => {
  const html = readFileSync(new URL("../../index_tablet.html", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const pick = (name) => html.match(new RegExp(`    (?:async )?function ${name}\\([\\s\\S]*?\\n    }\\n`))[0];
  const make = (tabletRows) => new Function("window", "getMainRows", "getRawValues", "normalizeText", "truthyCell", "convertDriveUrl", "detectMediaTypeForIndex", "captionTextToHtml",
    `const TABLET_DEFAULT_IMGS = ['https://d1', 'https://d2', 'https://d3'];${pick("getCheckedMediaFromSupabase")}${pick("mediaFromRows")}return getCheckedMediaFromSupabase;`)(
    { ComswSupabase: { fetchSheetRows: async (s) => { assert.equal(s, "메인 페이지_태블릿"); if (tabletRows instanceof Error) throw tabletRows; return tabletRows; } } },
    async () => [{ values: ["https://pc.jpg", "PC", "true"] }],
    (r) => r.values, (v) => String(v ?? "").trim(), (v) => String(v) === "true", (u) => u, () => "image", (t) => t);
  assert.deepEqual((await make([{ values: ["https://tab.jpg", "T", "true"] }])()).map((m) => m.url), ["https://tab.jpg"]);
  const none = await make([{ values: ["https://tab.jpg", "T", "false"] }])();
  assert.deepEqual(none.map((m) => m.url).sort(), ["https://d1", "https://d2", "https://d3"], "사용 중 없음 → 기본 3장");
  assert.ok(none.every((m) => m.captionHtml === "PC"), "문구는 PC 메인 첫 줄");
  assert.deepEqual((await make(new Error("x"))()).map((m) => m.url).sort(), ["https://d1", "https://d2", "https://d3"], "못 읽으면 기본 3장");
  assert.ok(html.includes("getCheckedMediaFromSupabase()\n        .then(onMediaLoaded)"), "화면이 실제로 이 함수를 씀");
});

test("Curriculum_full.html: 관리 화면 [홈페이지에서 보기] ?dept=&instructor=&subject= → 학과 열고 강사 상세·그 과목 커리큘럼(2026-12-08)", async () => {
  const html = readFileSync(new URL("../../Curriculum_full.html", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const src = html.match(/    function openFromLink\(\) \{[\s\S]*?\n    }\n/)[0];
  assert.ok(html.includes("tryHideLoadingOverlay();\n      openFromLink();"), "학과 목록을 받은 뒤 엶");
  const calls = [];
  const win = {};
  const run = (search) => new Function("location", "departmentsData", "openPanel", "window", "openInstructorLightbox", "selectSubject", `${src}return openFromLink;`)(
    { search }, [{ name: "아트웍학과" }, { name: "CG학과" }],
    (d) => { calls.push(["panel", d.name]); setTimeout(() => { win.currentInstructorsByDept = { [d.name]: [{ name: "김강사", subjects: ["AI베이직", "AI포토샵"] }, { name: "이 강사", subjects: ["CG1"] }] }; }, 50); },
    win, (d, i) => calls.push(["lightbox", d, i]), (i) => calls.push(["subject", i]))();
  run("?view=instructors&dept=" + encodeURIComponent("아트웍 학과") + "&instructor=" + encodeURIComponent("김강사") + "&subject=" + encodeURIComponent("AI포토샵"));
  await new Promise((r) => setTimeout(r, 500));
  assert.deepEqual(calls, [["panel", "아트웍학과"], ["lightbox", "아트웍학과", 0], ["subject", 1]]);
  calls.length = 0; delete win.currentInstructorsByDept;
  run("?view=instructors&dept=" + encodeURIComponent("CG학과") + "&instructor=" + encodeURIComponent("이강사"));
  await new Promise((r) => setTimeout(r, 500));
  assert.deepEqual(calls, [["panel", "CG학과"], ["lightbox", "CG학과", 1]], "띄어쓰기 무시, 과목 없으면 강사 상세까지");
  calls.length = 0;
  run("?view=instructors");
  assert.deepEqual(calls, [], "주소에 학과가 없으면 그대로");
});
