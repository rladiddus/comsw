// 홈페이지 로드맵(PC·태블릿): 한 단계 이름 합치기, 글이 길면 행이 늘어남(잘리지 않음)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

for (const page of ["roadmap.html", "roadmap_tablet.html"]) {
  const html = readFileSync(new URL(`../../${page}`, import.meta.url), "utf8").replaceAll("\r\n", "\n");
  test(`${page}: 관리 화면 [홈페이지에서 보기] 주소로 학과 표·과목 팝업 찾기(?dept=, ?subject=)`, () => {
    const pick = (name) => html.match(new RegExp(`    function ${name}\\([\\s\\S]*?\\n    }\\n`))[0];
    const find = new Function(`${pick("linkLabelHas")}${pick("findLinkTarget")}return findLinkTarget;`)();
    const list = [
      { deptName: "아트웍학과", subjects: [{ name: "AI베이직\nAI콘텐츠제작" }, { name: "AI포토샵" }, { name: "디지털 드로잉 1~2" }] },
      { deptName: "CG학과", subjects: [{ name: "AI베이직" }, { name: "CG1" }] },
    ];
    assert.equal(find(list, null, "아트웍 학과").dept.deptName, "아트웍학과", "학과 표: 띄어쓰기 무시");
    const t = find(list, "AI콘텐츠제작", null);
    assert.deepEqual([t.dept.deptName, t.index], ["아트웍학과", 0], "한 칸에 여러 과목");
    assert.deepEqual([find(list, "디지털 드로잉 2", null).index], [2], "번호 범위");
    assert.equal(find(list, "AI베이직", "CG학과").dept.deptName, "CG학과", "학과를 주면 그 학과에서");
    assert.equal(find(list, "CG1", "아트웍학과").dept.deptName, "CG학과", "그 학과에 없으면 다른 학과");
    assert.equal(find(list, "없는 과목", null), null);
    assert.ok(html.includes("renderRoadmap();\n          openFromLink();"), "로드맵을 그린 뒤 엶");
  });
  test(`${page}: 사이트 편집 로드맵 색(A = 제목·알약·막대 끝, B = 알약·막대 시작), 잘못된 값·빈 값은 기본색`, () => {
    const pick = (name) => html.match(new RegExp(`    function ${name}\\([\\s\\S]*?\\n    }\\n`))[0];
    const props = {};
    const doc = { documentElement: { style: { setProperty: (k, v) => { props[k] = v; } } } };
    const apply = new Function("document", `${pick("applyRoadmapColors")}return applyRoadmapColors;`)(doc);
    apply("", "");
    assert.deepEqual(props, {}, "비면 기본색 그대로");
    apply("#112233", "red");
    assert.deepEqual(props, { "--roadmap-blue": "#112233", "--bar-color": "linear-gradient(90deg, #FFE684 0%, #112233 100%)" });
    apply("#112233", "#AABBCC");
    assert.equal(props["--roadmap-yellow"], "#AABBCC");
    assert.equal(props["--bar-color"], "linear-gradient(90deg, #AABBCC 0%, #112233 100%)");
    assert.ok(html.includes("loadRoadmapColors();"), "화면을 열 때 읽음");
  });
  test(`${page}: 이름 끝 숫자·범위만 다른 과목은 한 이름으로`, () => {
    const pick = (name) => html.match(new RegExp(`    function ${name}\\([\\s\\S]*?\\n    }\\n`))[0];
    const split = new Function(`${pick("splitSubjectNames")}${pick("splitNumberedSequence")}${pick("mergeNumberedSubjectNames")}return splitSubjectNames;`)();
    assert.deepEqual(split("디지털 드로잉 1~2, 디지털 드로잉 3~4"), ["디지털 드로잉 1~4"]);
    assert.deepEqual(split("디지털 드로잉 5~6, 디지털 드로잉 7~12"), ["디지털 드로잉 5~12"]);
    assert.deepEqual(split("캐드1, 캐드2"), ["캐드 1~2"]);
    assert.deepEqual(split("캐드 1~2"), ["캐드 1~2"], "하나면 적힌 그대로");
    assert.deepEqual(split("CG5"), ["CG5"]);
    assert.deepEqual(split("AI포토샵, AI일러스트"), ["AI포토샵", "AI일러스트"]);
    const members = [];
    split("2D모션1, 2D모션2, AI영상기획", members);
    assert.deepEqual(members, [["2D모션1", "2D모션2"], ["AI영상기획"]], "보이는 이름마다 든 과목(대면 수업 색칠용)");
    assert.ok(html.includes(".name-part.offline { color: var(--roadmap-blue); }"));
    assert.ok(html.includes("normalizeText(values[27]) === '1'"));
    const isOff = new Function("offlineSubjectNames", "allSubjectNames", "nameKey", `${pick("isOfflineName")}return isOfflineName;`)(
      { "AI에이전트 1": true, "AI에이전트 2": true, "AI웹툰1": true, "CG1": true },
      { "AI에이전트 1": true, "AI에이전트 2": true, "AI웹툰1": true, "AI웹툰2": true, "CG1": true, "CG2": true, "디지털 드로잉 1~2": true },
      (n) => String(n || "").replace(/s+/g, " ").trim());
    assert.equal(isOff("AI에이전트 1~2"), true, "로드맵 칸에 합친 이름만 있어도 번호마다 과목을 찾음");
    assert.equal(isOff("AI웹툰 1~2"), false, "하나라도 대면이 아니면 파랑 아님");
    assert.equal(isOff("CG1"), true);
    assert.equal(isOff("디지털 드로잉 1~2"), false, "그 이름의 과목이 있으면 그 과목 기준");
    assert.equal(isOff("없는과목 1~3"), false);
  });
  test(`${page}: 학과 이름을 누르면 나오는 표는 학과 커리큘럼 페이지와 같은 과목(학과 구성 기준, 로드맵 단계 이름으로 찾지 않음)`, async () => {
    const pick = (name) => html.match(new RegExp(`    (?:async )?function ${name}\\([\\s\\S]*?\\n    }\\n`))[0];
    const raw = (dept, name, ord, o = "", u = "") => { const v = Array(26).fill(""); Object.assign(v, { 1: dept, 2: name, 6: "1개월", 14: o, 20: u, 25: ord }); return { values: v }; };
    const rows = [raw("", "", "", "웹학과", "WEB"), raw("웹, 시각편집", "AI포토샵", '{"웹":2}'), raw("웹", "UIUX2", '{"웹":4}'), raw("웹", "UIUX1", '{"웹":3}'), raw("시각편집", "시각편집 디자인", '{"시각편집":1}'), raw("웹", "UIUX1", '{"웹":3}')];
    const load = new Function("fetchSupabaseRowsForSheet", "CURRICULUM_SHEET_NAME", "normalizeText", "getRawValues",
      `${pick("deptOrdOf")}${pick("loadCurriculumSimpleByDeptFromSupabase")}return loadCurriculumSimpleByDeptFromSupabase;`)(
      async () => rows, "컴수원_전체수업", (v) => String(v ?? "").trim(), (r) => r.values);
    const r = await load("웹학과");
    assert.equal(r.engName, "WEB");
    assert.deepEqual(r.subjects.map((s) => s.name), ["AI포토샵", "UIUX1", "UIUX2"], "학과 구성 순서, 한 번씩");
    assert.ok(!html.includes("splitRoadmapSubjects"), "로드맵 단계 이름으로 찾던 옛 방식 없음");
  });
  test(`${page}: 과목명·설명을 높이로 자르지 않고 행 높이를 맞춤`, () => {
    const css = (sel) => html.match(new RegExp(`\\n    ${sel.replace(".", "\\.")} \\{([^}]*)\\}`))[1];
    assert.match(css(".subject-box"), /min-height: 89px/);
    assert.doesNotMatch(css(".subject-name"), /max-height|overflow/);
    assert.match(css(".subject-name"), /flex-shrink: 0/);
    assert.doesNotMatch(css(".subject-summary"), /max-height|overflow/);
    assert.match(html, /fitRowHeights\(\);/);
  });
}
