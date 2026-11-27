// RLS·commit_record 통합 테스트 (DATA.md 2장, TEST.md). 로컬 Supabase가 떠 있어야 한다.
// 실행: (저장소 루트) npx supabase start → (app) npm run test:db
// 사용자 2명(A, B)을 만들어 본인/타인/비회원 시나리오를 확인하고, 끝나면 지운다.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const st = JSON.parse(execSync("npx supabase status -o json", { cwd: "..", encoding: "utf8" }));
const URL = st.API_URL;
const ANON = st.ANON_KEY ?? st.PUBLISHABLE_KEY;
const SERVICE = st.SERVICE_ROLE_KEY ?? st.SECRET_KEY;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(URL, SERVICE, opts);
const anon = createClient(URL, ANON, opts);

type U = { id: string; db: SupabaseClient };
let A: U, B: U;

async function makeUser(): Promise<U> {
  const email = `rls-${randomUUID()}@test.local`;
  const password = randomBytes(18).toString("base64url"); // 실행마다 새로 만드는 로컬 테스트 값
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  assert.ifError(error);
  const db = createClient(URL, ANON, opts);
  const s = await db.auth.signInWithPassword({ email, password });
  assert.ifError(s.error);
  const p = await db.from("profiles").insert({ id: data.user!.id, age_confirmed: true });
  assert.ifError(p.error);
  return { id: data.user!.id, db };
}

const photo = (food = "bomdong") => ({
  p_food_id: food,
  p_route: "mart",
  p_method: "photo",
  p_album_year: 2027,
  p_app_month: "2027-01",
  p_gained: ["normal"],
  p_record_week: "2027-W03",
  p_streak_weeks: 1,
});
const receipt = (hash: string) => ({
  ...photo(),
  p_method: "receipt",
  p_gained: ["normal", "stamp:mart"],
  p_store_name: "테스트 마트",
  p_paid_at: new Date().toISOString(),
  p_receipt_hash: hash,
});
const hash = () => randomBytes(32).toString("hex");

before(async () => {
  A = await makeUser();
  B = await makeUser();
});
after(async () => {
  for (const u of [A, B]) if (u) await admin.auth.admin.deleteUser(u.id);
});

test("T1 타인의 profiles는 안 보인다, 비회원은 아무것도 못 본다", async () => {
  const mine = await A.db.from("profiles").select("id");
  assert.deepEqual(
    mine.data?.map((r) => r.id),
    [A.id],
  );
  const other = await B.db.from("profiles").select("id").eq("id", A.id);
  assert.equal(other.data?.length, 0);
  const none = await anon.from("profiles").select("id");
  assert.equal(none.data?.length ?? 0, 0);
});

test("F-AUTH-01 만 14세 확인 없이는 profiles를 만들 수 없다", async () => {
  const email = `rls-${randomUUID()}@test.local`;
  const password = randomBytes(18).toString("base64url");
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const db = createClient(URL, ANON, opts);
  await db.auth.signInWithPassword({ email, password });
  const r = await db.from("profiles").insert({ id: data.user!.id, age_confirmed: false });
  assert.ok(r.error);
  await admin.auth.admin.deleteUser(data.user!.id);
});

test("F-REC-03 사진 인증 → 칸이 생기고, 남은 그 칸을 못 본다", async () => {
  const r = await A.db.rpc("commit_record", photo());
  assert.ifError(r.error);
  const cell = await A.db.from("album_cells").select("normal,holo").eq("food_id", "bomdong").single();
  assert.deepEqual(cell.data, { normal: true, holo: false });
  const peek = await B.db.from("album_cells").select("*").eq("user_id", A.id);
  assert.equal(peek.data?.length, 0);
  const rec = await B.db.from("records").select("*").eq("user_id", A.id);
  assert.equal(rec.data?.length, 0);
});

test("F-REC-03 사진 인증은 서버에서도 일반 씰까지만", async () => {
  const r = await A.db.rpc("commit_record", { ...photo(), p_gained: ["normal", "holo"] });
  assert.match(r.error?.message ?? "", /ROUTE_NOT_ALLOWED/);
  const v = await A.db.rpc("commit_record", { ...photo(), p_route: "visit" });
  assert.match(v.error?.message ?? "", /ROUTE_NOT_ALLOWED/);
});

test("F-REC-02 AC-2 같은 영수증은 다른 사용자도 다시 못 쓴다", async () => {
  const h = hash();
  assert.ifError((await A.db.rpc("commit_record", receipt(h))).error);
  const again = await B.db.rpc("commit_record", receipt(h));
  assert.match(again.error?.message ?? "", /DUPLICATE_RECEIPT/);
  const recs = await B.db.from("records").select("id");
  assert.equal(recs.data?.length, 0); // 거절되면 아무것도 안 남는다 (한 트랜잭션)
});

test("T7 서버 시각 기준 30일 넘은 영수증은 시연 플래그가 있어도 거절", async () => {
  const old = new Date(Date.now() - 40 * 86400000).toISOString();
  const r = await A.db.rpc("commit_record", { ...receipt(hash()), p_paid_at: old, p_simulated: true });
  assert.match(r.error?.message ?? "", /DATE_EXPIRED/);
});

test("P-SEAL-01 단계는 켜지기만 하고 첫 도장 기록은 유지된다", async () => {
  const before = await A.db.from("album_cells").select("stamps").eq("food_id", "bomdong").single();
  assert.ifError((await A.db.rpc("commit_record", { ...receipt(hash()), p_gained: [] })).error);
  const now = await A.db.from("album_cells").select("normal,stamps").eq("food_id", "bomdong").single();
  assert.equal(now.data?.normal, true);
  assert.deepEqual(now.data?.stamps, before.data?.stamps);
});

test("DATA 2장 클라이언트는 기록·칸을 직접 쓰거나 연속 주를 못 바꾼다", async () => {
  const ins = await A.db
    .from("records")
    .insert({
      user_id: A.id,
      food_id: "x",
      route: "mart",
      method: "photo",
      album_year: 2027,
      app_month: "2027-01",
    });
  assert.ok(ins.error);
  const cell = await A.db.from("album_cells").update({ gold: true }).eq("user_id", A.id).select();
  assert.equal(cell.data?.length ?? 0, 0);
  const streak = await A.db.from("profiles").update({ streak_weeks: 99 }).eq("id", A.id);
  assert.ok(streak.error);
  const fav = await A.db
    .from("profiles")
    .update({ favorites: ["oyster"] })
    .eq("id", A.id);
  assert.ifError(fav.error);
});

test("F-LAND-01 AC-5 출시 알림: 비회원은 넣기만, 읽기는 못 한다", async () => {
  const email = `wait-${randomUUID()}@test.local`;
  assert.ifError((await anon.from("launch_waitlist").insert({ email })).error);
  const dup = await anon.from("launch_waitlist").insert({ email });
  assert.equal(dup.error?.code, "23505"); // 앱은 이것도 같은 성공 메시지로 보인다
  const read = await anon.from("launch_waitlist").select("email");
  assert.equal(read.data?.length ?? 0, 0);
  await admin.from("launch_waitlist").delete().eq("email", email);
});

test("F-AUTH-02 AC-2 계정 삭제 → 모든 행이 CASCADE로 사라진다", async () => {
  const C = await makeUser();
  await C.db.rpc("commit_record", photo());
  await C.db.rpc("commit_record", receipt(hash()));
  assert.ifError((await admin.auth.admin.deleteUser(C.id)).error);
  for (const [t, col] of [
    ["profiles", "id"],
    ["records", "user_id"],
    ["album_cells", "user_id"],
    ["badges", "user_id"],
    ["receipt_hashes", "owner_id"],
  ] as const) {
    const r = await admin.from(t).select("*", { count: "exact", head: true }).eq(col, C.id);
    assert.equal(r.count, 0, t);
  }
});
