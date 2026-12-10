// V4 5단계(20261119050000): 방학 특강 구성·홈페이지 특강, 특강 정보, 사이트 편집 탭별 저장(바로 공개).
import test from "node:test";
import assert from "node:assert/strict";
import { freshDb, as } from "./pg.mjs";

const HEAD = { sub: "uid-h", role: "authenticated", comsw_role: "head" };
const TEACHER = { sub: "uid-t", role: "authenticated", comsw_role: "teacher" };

async function setup() {
  const db = await freshDb();
  await as(db, null);
  const one = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.id;
  const ids = {
    s1: await one(`insert into subjects(name) values ('포토샵') returning id`),
    s2: await one(`insert into subjects(name) values ('일러스트') returning id`),
    d: await one(`insert into departments(name) values ('시각학과') returning id`),
    m1: await one(`insert into main_media(url, caption, sort_order) values ('https://a/1.mp4', '하나', 0) returning id`),
    m2: await one(`insert into main_media(url, caption, sort_order) values ('https://a/2.jpg', '둘', 1) returning id`),
    menu: await one(`insert into menus(name, side, sort_order) values ('전체 수업', 'right', 0) returning id`),
  };
  await as(db, "authenticated", HEAD);
  await db.query(`select comsw_publish()`);
  return { db, ...ids };
}
const latest = async (db) => { await as(db, null); const r = (await db.query(`select rows from site_snapshots order by id desc limit 1`)).rows[0].rows; await as(db, "authenticated", HEAD); return r; };
const sheet = (rows, name) => rows.filter((r) => r.sheet_name === name).map((r) => r.data.values);

test("방학 특강: 만들기·과목 구성·홈페이지 특강, 빼기는 연결만", async () => {
  const { db, s1, s2 } = await setup();
  const { rows: [{ v }] } = await db.query(`select comsw_v4_save_vacation(null, '2026 겨울', $1::uuid[], true) v`, [[s1, s2]]);
  await db.query(`select comsw_v4_save_vacation($1, '2026 겨울방학', $2::uuid[], false)`, [v, [s2]]);
  await as(db, null);
  assert.deepEqual((await db.query(`select subject_id from vacation_set_subjects where set_id = $1`, [v])).rows.map((r) => r.subject_id), [s2]);
  assert.equal((await db.query(`select count(*)::int n from subjects where id = $1`, [s1])).rows[0].n, 1, "과목은 그대로");
  assert.equal((await db.query(`select value from site_settings where key = 'vacation_set_id'`)).rows[0].value, v);
  assert.equal((await db.query(`select name, is_vacation from curriculum_sets where id = $1`, [v])).rows[0].name, "2026 겨울방학");
});

test("특강: 새로 만들고 고치면 바로 공개, 포스터는 http(s)만", async () => {
  const { db } = await setup();
  await assert.rejects(db.query(`select comsw_v4_save_seminar(null, $1::jsonb)`, [JSON.stringify({ title: "x", poster_url: "javascript:alert(1)" })]), /포스터/);
  const { rows: [{ v }] } = await db.query(`select comsw_v4_save_seminar(null, $1::jsonb) v`, [JSON.stringify({ title: "AI 특강", capacity: "30", poster_url: "https://p/a.png" })]);
  await db.query(`select comsw_v4_save_seminar($1, $2::jsonb)`, [v, JSON.stringify({ title: "AI 특강", place: "3층", capacity: "30", is_listed: true })]);
  const s = sheet(await latest(db), "특강 및 세미나");
  assert.equal(s[0][1], "AI 특강");
  assert.equal(s[0][5], "3층");
});

test("사이트 편집: 메인은 여러 개 순서·빠진 것만 지움, 메뉴는 보이는 이름만(이동용 이름 그대로), 탭마다 바로 공개", async () => {
  const { db, m1, m2, menu, d } = await setup();
  await db.query(`select comsw_v4_save_site('main', $1::jsonb)`, [JSON.stringify({ items: [
    { id: m2, url: "https://a/2.jpg", caption: "둘(고침)", is_active: true }, { url: "https://a/3.jpg", caption: "셋" },
  ] })]);
  await as(db, null);
  const mm = (await db.query(`select id, caption from main_media order by sort_order`)).rows;
  assert.deepEqual(mm.map((r) => r.caption), ["둘(고침)", "셋"]);
  assert.ok(!mm.some((r) => r.id === m1), "빠진 것만 지움");
  await as(db, "authenticated", HEAD);
  await db.query(`select comsw_v4_save_site('menu', $1::jsonb)`, [JSON.stringify({ items: [{ id: menu, label: "로드맵", side: "left", sort_order: 3 }] })]);
  await db.query(`select comsw_v4_save_site('dept', $1::jsonb)`, [JSON.stringify({ id: d, image_url: "https://a/d.jpg", description: "소개" })]);
  await assert.rejects(db.query(`select comsw_v4_save_site('dept', $1::jsonb)`, [JSON.stringify({ id: d, image_url: "javascript:x" })]), /http\(s\)/);
  const rows = await latest(db);
  const menuRow = sheet(rows, "메인 페이지").find((v) => v[4] === "전체 수업");
  assert.deepEqual([menuRow[4], menuRow[6], menuRow[10]], ["전체 수업", "왼쪽", "로드맵"]);
  assert.ok(sheet(rows, "컴수원_전체수업").some((v) => v[14] === "시각학과" && v[15] === "https://a/d.jpg" && v[17] === "소개"));
});

test("선생님은 사이트·특강·방학 특강을 저장할 수 없다", async () => {
  const { db } = await setup();
  await as(db, "authenticated", TEACHER);
  await assert.rejects(db.query(`select comsw_v4_save_site('main', '{"items":[]}'::jsonb)`), /권한/);
  await assert.rejects(db.query(`select comsw_v4_save_seminar(null, '{"title":"x"}'::jsonb)`), /권한/);
  await assert.rejects(db.query(`select comsw_v4_save_vacation(null, 'x', '{}'::uuid[], false)`), /권한/);
});

test("태블릿 메인(20261207010000): PC 메인과 따로 저장·공개, 서로 안 지움, 선생님은 못 함", async () => {
  const { db, m1 } = await setup();
  await db.query(`select comsw_v4_save_site('main_tablet', $1::jsonb)`, [JSON.stringify({ items: [{ url: "https://a/t1.jpg", caption: "태블릿", is_active: true }, { url: "https://a/t2.jpg", caption: "", is_active: false }] })]);
  let rows = await latest(db);
  assert.deepEqual(sheet(rows, "메인 페이지_태블릿"), [["https://a/t1.jpg", "태블릿", "true"], ["https://a/t2.jpg", "", "false"]]);
  assert.ok(sheet(rows, "메인 페이지").some((v) => v[0] === "https://a/1.mp4"), "PC 메인 그대로");
  await assert.rejects(db.query(`select comsw_v4_save_site('main_tablet', $1::jsonb)`, [JSON.stringify({ items: [{ url: "javascript:x" }] })]), /http\(s\)/);
  await db.query(`select comsw_v4_save_site('main', $1::jsonb)`, [JSON.stringify({ items: [{ id: m1, url: "https://a/1.mp4", caption: "하나", is_active: true }] })]);
  rows = await latest(db);
  assert.equal(sheet(rows, "메인 페이지_태블릿").length, 2, "PC 저장이 태블릿을 지우지 않음");
  await as(db, null);
  const t = (await db.query(`select id from main_media_tablet order by sort_order`)).rows;
  await as(db, "authenticated", HEAD);
  await db.query(`select comsw_v4_save_site('main_tablet', $1::jsonb)`, [JSON.stringify({ items: [{ id: t[1].id, url: "https://a/t2.jpg", caption: "둘", is_active: true }] })]);
  assert.deepEqual(sheet(await latest(db), "메인 페이지_태블릿"), [["https://a/t2.jpg", "둘", "true"]], "빠진 것만 지움");
  await as(db, "authenticated", TEACHER);
  await assert.rejects(db.query(`select comsw_v4_save_site('main_tablet', '{"items":[]}'::jsonb)`), /권한/);
});

test("로드맵 꾸미기(20261207020000): 색 A·B·로고 저장·공개, 잘못된 색·주소 거절, 다른 탭은 그대로, 선생님은 못 함", async () => {
  const { db } = await setup();
  assert.deepEqual(sheet(await latest(db), "로드맵 설정"), [["", ""]], "처음엔 비어 있음(기본색)");
  await db.query(`select comsw_v4_save_site('roadmap', $1::jsonb)`, [JSON.stringify({ color_a: "#112233", color_b: "#ffeeaa", logo_url: "https://a/logo.webp" })]);
  const rows = await latest(db);
  assert.deepEqual(sheet(rows, "로드맵 설정"), [["#112233", "#FFEEAA"]]);
  assert.equal(sheet(rows, "메인 페이지")[0][9], "https://a/logo.webp", "로고는 원래대로 메인 페이지 J열");
  await assert.rejects(db.query(`select comsw_v4_save_site('roadmap', '{"color_a":"red"}'::jsonb)`), /#RRGGBB/);
  await assert.rejects(db.query(`select comsw_v4_save_site('roadmap', '{"logo_url":"javascript:x"}'::jsonb)`), /http\(s\)/);
  await db.query(`select comsw_v4_save_site('main_tablet', $1::jsonb)`, [JSON.stringify({ items: [{ url: "https://a/t.jpg", caption: "", is_active: true }] })]);
  assert.equal(sheet(await latest(db), "메인 페이지_태블릿").length, 1, "앞 단계 함수로 넘김");
  assert.deepEqual(sheet(await latest(db), "로드맵 설정"), [["#112233", "#FFEEAA"]]);
  await as(db, "authenticated", TEACHER);
  await assert.rejects(db.query(`select comsw_v4_save_site('roadmap', '{}'::jsonb)`), /권한/);
});

test("방학 특강 배경(20261210020000): 공개 중인 특강 배경, 없으면 공통 배경, http(s)만, 선생님은 못 함", async () => {
  const { db } = await setup();
  await as(db, null);
  await db.query(`insert into menus(name, side, sort_order) values ('방학 특강', 'right', 1)`);
  await db.query(`insert into site_settings(key, value) values ('vacation_background_url', 'https://a/common.jpg')`);
  await as(db, "authenticated", HEAD);
  await db.query(`select comsw_publish()`);
  const { rows: [{ v }] } = await db.query(`select comsw_v4_save_vacation(null, '2026 겨울', '{}'::uuid[], true) v`);
  const bgOf = async () => sheet(await latest(db), "메인 페이지").find((x) => x[8] === "2026 겨울")[9];
  assert.equal(await bgOf(), "https://a/common.jpg", "없으면 공통 배경");
  await db.query(`select comsw_v4_set_vacation_background($1, 'https://a/winter.jpg')`, [v]);
  assert.equal(await bgOf(), "https://a/winter.jpg");
  await assert.rejects(db.query(`select comsw_v4_set_vacation_background($1, 'javascript:x')`, [v]), /http\(s\)/);
  await db.query(`select comsw_v4_set_vacation_background($1, '')`, [v]);
  assert.equal(await bgOf(), "https://a/common.jpg", "지우면 공통 배경으로");
  await as(db, "authenticated", TEACHER);
  await assert.rejects(db.query(`select comsw_v4_set_vacation_background($1, 'https://a/x.jpg')`, [v]), /권한/);
});

test("방학 특강 공개 자료(20261210030000): 그 특강에 넣은 과목 줄만, 넣으면 다시 나옴", async () => {
  const { db, s1, s2 } = await setup();
  const { rows: [{ v }] } = await db.query(`select comsw_v4_save_vacation(null, '2026 겨울', $1::uuid[], true) v`, [[s2]]);
  await as(db, null);
  const t = (await db.query(`insert into instructors(name) values ('김강사') returning id`)).rows[0].id;
  for (const s of [s1, s2]) await db.query(`insert into instructor_curricula(set_id, instructor_id, subject_id, step_label, written, status, vacation)
    values ($1, $2, $3, '1단계', '내용', 'approved', true)`, [v, t, s]);
  await as(db, "authenticated", HEAD);
  await db.query(`select comsw_publish()`);
  assert.deepEqual(sheet(await latest(db), "2026 겨울").map((x) => x[1]), ["일러스트"], "특강에 없는 포토샵은 빠짐");
  await db.query(`select comsw_v4_save_vacation($1, '2026 겨울', $2::uuid[], true)`, [v, [s1, s2]]);
  assert.deepEqual(sheet(await latest(db), "2026 겨울").map((x) => x[1]).sort(), ["일러스트", "포토샵"]);
});

test("방학 특강 과목 순서(20261210040000): 저장한 배열 순서대로 공개 줄 번호, 순서 바꾸면 다시", async () => {
  const { db, s1, s2 } = await setup();
  const { rows: [{ v }] } = await db.query(`select comsw_v4_save_vacation(null, '2026 겨울', $1::uuid[], true) v`, [[s2, s1]]);
  await as(db, null);
  const t = (await db.query(`insert into instructors(name) values ('김강사') returning id`)).rows[0].id;
  for (const s of [s1, s2]) await db.query(`insert into instructor_curricula(set_id, instructor_id, subject_id, step_label, written, status, vacation)
    values ($1, $2, $3, '1단계', '내용', 'approved', true)`, [v, t, s]);
  assert.deepEqual((await db.query(`select subject_id from vacation_set_subjects where set_id = $1 order by sort_order`, [v])).rows.map((r) => r.subject_id), [s2, s1]);
  await as(db, "authenticated", HEAD);
  await db.query(`select comsw_publish()`);
  const order = async () => (await latest(db)).filter((r) => r.sheet_name === "2026 겨울").sort((a, b) => a.row_number - b.row_number).map((r) => r.data.values[1]);
  assert.deepEqual(await order(), ["일러스트", "포토샵"]);
  await db.query(`select comsw_v4_save_vacation($1, '2026 겨울', $2::uuid[], true)`, [v, [s1, s2]]);
  assert.deepEqual(await order(), ["포토샵", "일러스트"]);
});
