// 대면 수업(20261204010000): 체크하면 바로 공개, 전체수업 행 인덱스 27에 '1', 권한 없음·삭제 과목은 막음.
import test from "node:test";
import assert from "node:assert/strict";
import { freshDb, as } from "./pg.mjs";

test("대면 수업: 켜기·끄기 바로 공개, 삭제 과목·권한 없음은 막음", async () => {
  const db = await freshDb();
  await as(db, null);
  const one = async (sql) => (await db.query(sql)).rows[0]?.id;
  const a = await one(`insert into subjects(name, sort_order) values ('AI베이직', 0) returning id`);
  const gone = await one(`insert into subjects(name, sort_order, deleted_at) values ('옛과목', 1, now()) returning id`);
  await db.query(`insert into site_snapshots(published_by, rows) values ('t', comsw_build_rows())`);
  const cell = async (name) => {
    const rows = (await db.query(`select rows from site_snapshots order by id desc limit 1`)).rows[0].rows;
    return rows.find((x) => x.sheet_name === "컴수원_전체수업" && x.data.values[2] === name).data.values[27];
  };
  assert.equal(await cell("AI베이직"), "");

  const head = () => as(db, "authenticated", { sub: "h", role: "authenticated", comsw_role: "head" });
  const set = (id, on) => db.query(`select comsw_v4_set_offline($1, $2)`, [id, on]);
  await head();
  await set(a, true);
  await as(db, null);
  assert.equal(await cell("AI베이직"), "1", "켜면 바로 공개");

  await head();
  await set(a, false);
  await assert.rejects(set(gone, true), /삭제/);
  await as(db, null);
  assert.equal(await cell("AI베이직"), "", "끄면 빈 칸");

  await as(db, "authenticated", { sub: "o", role: "authenticated", comsw_role: "observer" });
  await assert.rejects(set(a, true), /권한/);
});
