import { test } from "node:test";
import assert from "node:assert/strict";
import { computeGain, EMPTY_CELL, type Cell } from "./seal.ts";
import { checkRecord } from "./recordPolicy.ts";
import type { Food } from "./food.ts";

const bomdong: Food = {
  id: "bomdong",
  name: "봄동",
  type: "seasonal",
  category: "veg",
  seasonByMonth: [2, 2, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  easyToBuy: true,
};
const jjamppong: Food = {
  id: "gunsan_jjamppong",
  name: "군산 짬뽕",
  type: "regional",
  category: "regional",
  seasonByMonth: Array(12).fill(0),
  easyToBuy: false,
};

test("F-REC-02 AC-1 1월(절정) 첫 영수증 마트 인증 → 일반·홀로그램·마트 도장", () => {
  const r = computeGain(bomdong, 1, EMPTY_CELL, "receipt", "mart");
  assert.deepEqual(r.gained, ["normal", "holo", "stamp:mart"]);
  assert.deepEqual(r.next, { normal: true, holo: true, gold: false, stamps: ["mart"] });
});

test("F-REC-02 AC-3 같은 경로 재인증 → 변화 없음", () => {
  const cell: Cell = { normal: true, holo: true, gold: false, stamps: ["mart"] };
  const r = computeGain(bomdong, 1, cell, "receipt", "mart");
  assert.deepEqual(r.gained, []);
  assert.deepEqual(r.next, cell);
});

test("F-REC-02 AC-4 도장 3칸 + 산지 방문 → 금테", () => {
  const cell: Cell = { normal: true, holo: false, gold: false, stamps: ["mart", "restaurant", "online"] };
  const r = computeGain(bomdong, 3, cell, "receipt", "visit");
  assert.deepEqual(r.gained, ["stamp:visit", "gold"]);
  assert.equal(r.next.gold, true);
});

test("F-REC-02 지역 음식: 홀로그램 없음, 산지 방문이면 금테", () => {
  const r = computeGain(jjamppong, 7, EMPTY_CELL, "receipt", "visit");
  assert.deepEqual(r.gained, ["normal", "stamp:visit", "gold"]);
});

test("F-REC-03 AC-1 사진 인증은 절정이어도 일반 씰만", () => {
  const r = computeGain(bomdong, 1, EMPTY_CELL, "photo", "mart");
  assert.deepEqual(r.gained, ["normal"]);
  assert.deepEqual(r.next, { normal: true, holo: false, gold: false, stamps: [] });
});

test("F-REC-03 AC-4 일반 씰이 있으면 사진 재인증은 기록만", () => {
  const cell: Cell = { normal: true, holo: false, gold: false, stamps: [] };
  assert.deepEqual(computeGain(bomdong, 1, cell, "photo", "mart").gained, []);
});

const today = "2027-01-20";

test("F-REC-02 AC-5 제철 아닌 달 → NOT_IN_SEASON", () => {
  assert.equal(
    checkRecord({ food: bomdong, method: "photo", route: "mart", month: 7, today }),
    "NOT_IN_SEASON",
  );
});

test("F-REC-03 AC-2 사진 + 산지 방문 → ROUTE_NOT_ALLOWED", () => {
  assert.equal(
    checkRecord({ food: bomdong, method: "photo", route: "visit", month: 1, today }),
    "ROUTE_NOT_ALLOWED",
  );
});

test("P-REC-01 지역 음식은 산지 방문·온라인만", () => {
  assert.equal(
    checkRecord({ food: jjamppong, method: "receipt", route: "mart", month: 1, today, paidAt: today }),
    "ROUTE_NOT_ALLOWED",
  );
  assert.equal(
    checkRecord({ food: jjamppong, method: "receipt", route: "online", month: 1, today, paidAt: today }),
    null,
  );
});

test("P-REC-01 영수증 결제일은 30일 이내, 미래 불가", () => {
  const base = { food: bomdong, method: "receipt" as const, route: "mart" as const, month: 1, today };
  assert.equal(checkRecord({ ...base, paidAt: "2026-12-21" }), null); // 30일 전
  assert.equal(checkRecord({ ...base, paidAt: "2026-12-20" }), "DATE_EXPIRED"); // 31일 전
  assert.equal(checkRecord({ ...base, paidAt: "2027-01-21" }), "DATE_EXPIRED"); // 미래
  assert.equal(checkRecord({ ...base, paidAt: "2026-12-20", simulated: true }), null); // 개발 빌드 시연
});
