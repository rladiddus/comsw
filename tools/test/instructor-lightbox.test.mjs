// 강사별 커리큘럼 크게 보기(PC·태블릿): 이전·다음은 누른 과목의 단계만(같은 강사의 다른 과목과 섞이지 않게)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

for (const page of ["Curriculum_full.html", "Curriculum_full_tablet.html"]) {
  test(`${page}: 누른 과목의 단계만 넘김`, () => {
    const html = readFileSync(new URL(`../../${page}`, import.meta.url), "utf8").replaceAll("\r\n", "\n");
    const fn = html.match(/  function _showInstructorWeekLightbox\([\s\S]*?\n  }\n/)[0];
    const window = {};
    let opened = null;
    new Function("window", "openLightbox", `${fn}_showInstructorWeekLightbox(arguments[2], "포트폴리오", "2단계");`)(window, (i) => { opened = i; },
      ["포토샵", "포트폴리오", "일러스트"].flatMap((s) => [1, 2, 3, 4].map((n) => ({ subjectName: s, week: { title: `${n}단계` } }))));
    assert.deepEqual(window.flatWeeksForLightbox.map((x) => x.subjectName + x.week.title), ["포트폴리오1단계", "포트폴리오2단계", "포트폴리오3단계", "포트폴리오4단계"]);
    assert.equal(opened, 1);
  });
}

// 커리큘럼은 학과별로 저장되지만, 보고 있는 학과에 없으면 같은 강사·과목의 다른 학과 것을 보여 준다(2026-12-23)
for (const page of ["Curriculum_full.html", "Curriculum_full_tablet.html"]) {
  test(`${page}: 이 학과에 없는 강사 커리큘럼은 다른 학과 것으로`, async () => {
    const html = readFileSync(new URL(`../../${page}`, import.meta.url), "utf8").replaceAll("\r\n", "\n");
    const pick = (name) => html.match(new RegExp(`    (?:async )?function ${name}\\([\\s\\S]*?\\n    }\\n`))[0];
    const steps = (who, subj, text) => [1, 2, 3, 4].map((n) => [who, subj, `${n}단계`, "", `${text}${n}`, ""]);
    const sheets = {
      "시각편집학과": [...steps("박현민", "AI베이직", "시각"), ...steps("박현민", "AI포토샵", "포토샵"), ...steps("김미정", "AI베이직", "미정시각")],
      "AI학과": steps("김미정", "AI베이직", "미정AI"),
      "웹학과": steps("박현민", "AI베이직", "웹"),
    };
    const fetched = [];
    const api = new Function("departmentsData", "fetchSupabaseRowsForSheet", "getInstructorListFromSupabase", `
      const getSupabaseSourceId = (x) => x, getRawValues = (r) => r, normalizeText = (v) => String(v ?? "").trim();
      const curriculumMatchKey = (v) => normalizeText(v).replace(/\\s+/g, ""), convertDriveUrl = (v) => v;
      ${["buildInstructorCurriculumRecords", "getInstructorRecords", "getInstructorCurriculumFromSupabase", "getAllInstructorCurriculumFromSupabase"].map(pick).join("")}
      return { one: getInstructorCurriculumFromSupabase, all: getAllInstructorCurriculumFromSupabase };`)(
      ["시각편집학과", "AI학과", "고장학과", "웹학과"].map((name) => ({ name })),
      async (sheet) => { fetched.push(sheet); if (sheet === "고장학과") throw new Error("x"); return sheets[sheet]; },
      async () => [{ name: "박현민", subjects: ["AI베이직"] }, { name: "김미정", subjects: ["AI베이직"] }]);
    const texts = async (d, i, s) => (await api.one(d, i, s)).weeks.map((w) => w.content);
    assert.deepEqual(await texts("AI학과", "박현민", "AI베이직"), ["시각1", "시각2", "시각3", "시각4"], "여러 학과에 있으면 앞 학과 하나만(8단계로 안 섞임)");
    fetched.length = 0;
    assert.deepEqual(await texts("AI학과", "김미정", "AI베이직"), ["미정AI1", "미정AI2", "미정AI3", "미정AI4"], "이 학과 것이 있으면 그대로");
    assert.deepEqual(fetched, ["AI학과"], "이 학과에 있으면 다른 학과를 읽지 않음");
    assert.deepEqual(await texts("AI학과", "박현민", "없는과목"), []);
    assert.deepEqual((await api.all("AI학과", "박현민")).items.map((x) => x.subjectName + x.week.content), ["AI베이직시각1", "AI베이직시각2", "AI베이직시각3", "AI베이직시각4"], "크게 보기도 같음, 담당 과목만");
  });
}
