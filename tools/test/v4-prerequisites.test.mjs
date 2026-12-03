// 선수강 과목(20261203010000): 저장하면 바로 공개, 전체수업 행 인덱스 26에 이름(줄바꿈), 권한·잘못된 값은 막음.
import test from "node:test";
import assert from "node:assert/strict";
import { freshDb, as } from "./pg.mjs";

test("선수강 과목: 저장·공개·빼기, 자기 자신·삭제 과목·권한 없음은 막음", async () => {
  const db = await freshDb();
  await as(db, null);
  const one = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.id;
  const basic = await one(`insert into subjects(name, sort_order) values ('AI베이직', 0) returning id`);
  const contents = await one(`insert into subjects(name, sort_order) values ('AI콘텐츠제작', 1) returning id`);
  const ps = await one(`insert into subjects(name, sort_order) values ('AI포토샵', 2) returning id`);
  const gone = await one(`insert into subjects(name, sort_order, deleted_at) values ('옛과목', 3, now()) returning id`);
  await db.query(`insert into site_snapshots(published_by, rows) values ('t', comsw_build_rows())`);
  const cell = async (name) => {
    const rows = (await db.query(`select rows from site_snapshots order by id desc limit 1`)).rows[0].rows;
    const r = rows.find((x) => x.sheet_name === "컴수원_전체수업" && x.data.values[2] === name);
    return r.data.values[26];
  };
  assert.equal(await cell("AI포토샵"), "");

  await as(db, "authenticated", { sub: "h", role: "authenticated", comsw_role: "head" });
  const save = (id, ids) => db.query(`select comsw_v4_save_prereqs($1, $2::uuid[])`, [id, ids]);
  await save(ps, [contents, basic]);
  await as(db, null);
  assert.equal(await cell("AI포토샵"), "AI콘텐츠제작\nAI베이직", "고른 순서대로, 바로 공개");
  assert.equal(await cell("AI베이직"), "");

  await as(db, "authenticated", { sub: "h", role: "authenticated", comsw_role: "head" });
  await assert.rejects(save(ps, [ps]), /확인해주세요/);
  await assert.rejects(save(ps, [gone]), /확인해주세요/);
  await save(ps, []);
  await as(db, null);
  assert.equal(await cell("AI포토샵"), "", "모두 빼면 빈 칸");

  await as(db, "authenticated", { sub: "o", role: "authenticated", comsw_role: "observer" });
  await assert.rejects(save(ps, [basic]), /권한/);
});
