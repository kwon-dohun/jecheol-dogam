import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { daysLeft, homeGrid, seasonSummary, statusOf, type Food } from "./food.ts";

const food = (id: string, name: string, code: string, extra: Partial<Food> = {}): Food => ({
  id,
  name,
  type: "seasonal",
  category: "veg",
  seasonByMonth: [...code].map(Number),
  easyToBuy: false,
  ...extra,
});
const bomdong = food("bomdong", "봄동", "223000000000");
const tangerine = food("tangerine", "귤", "233000000112", { category: "fruit" });
const crab = food("blue_crab", "꽃게", "000123001230", { category: "seafood" });
const oyster = food("oyster", "굴", "233000000012", { category: "seafood" });
const strawberry = food("strawberry", "딸기", "122330000000", { category: "fruit" });

test("F-DISH-01 AC-1 봄동 달력 요약", () => {
  assert.equal(statusOf(bomdong, 1), 2);
  assert.equal(statusOf(bomdong, 3), 3);
  assert.equal(seasonSummary(bomdong), "1월~3월 제철 · 1~2월이 제일 맛있어요");
});

test("F-DISH-01 해를 넘는 제철과 두 번 오는 제철", () => {
  assert.equal(seasonSummary(tangerine), "10월~3월 제철 · 12~1월이 제일 맛있어요");
  assert.equal(seasonSummary(crab), "4월~6월, 9월~11월 제철 · 5월, 10월이 제일 맛있어요");
});

test("F-HOME-01 AC-1 1월: 제철만, 절정·홀로그램 미획득이 맨 앞", () => {
  const grid = homeGrid([strawberry, crab, bomdong, oyster], 1, {
    cells: { oyster: { normal: true, holo: true, gold: false } },
  });
  // 봄동: 절정·홀로그램 없음 → 맨 앞. 굴: 절정이지만 홀로그램 받음 → 나머지. 꽃게: 1월 코드 0 → 빠짐.
  assert.deepEqual(
    grid.map((f) => f.id),
    ["bomdong", "oyster", "strawberry"],
  );
});

test("F-HOME-01 정렬: 절정 미획득 → 막바지 → 찜 → 나머지 → 다 모은 것", () => {
  const late = food("late", "막바지", "300000000000");
  const fav = food("fav", "찜", "100000000000");
  const rest = food("rest", "나머지", "100000000000");
  const done = food("done", "완료", "200000000000");
  const peak = food("peak", "절정", "200000000000");
  const grid = homeGrid([done, rest, fav, late, peak], 1, {
    favorites: ["fav"],
    cells: { done: { normal: true, holo: true, gold: true } },
  });
  assert.deepEqual(
    grid.map((f) => f.id),
    ["peak", "late", "fav", "rest", "done"],
  );
});

test("F-HOME-01 AC-5 숨긴 종류와 지역 음식은 빠진다", () => {
  const regional = food("jjamppong", "군산 짬뽕", "000000000000", { type: "regional", category: "regional" });
  const grid = homeGrid([bomdong, oyster, regional], 1, { hidden: ["seafood"] });
  assert.deepEqual(
    grid.map((f) => f.id),
    ["bomdong"],
  );
});

test("F-HOME-01 막바지 D-day는 제철 끝 달 말일까지", () => {
  assert.equal(daysLeft(bomdong, { y: 2027, m: 3, d: 25 }), 6);
  assert.equal(daysLeft(tangerine, { y: 2027, m: 3, d: 1 }), 30);
});

test("foods.json: 33종, 모든 달 제철 6종 이상, 절정 없는 달 없음", () => {
  const data = JSON.parse(readFileSync(new URL("../../data/foods.json", import.meta.url), "utf8"));
  const foods: Food[] = data.foods;
  assert.equal(foods.length, 33);
  for (let m = 1; m <= 12; m++) {
    const seasonal = foods.filter((f) => f.type === "seasonal" && statusOf(f, m) > 0);
    assert.ok(seasonal.length >= 6, `${m}월 ${seasonal.length}종`);
    assert.ok(
      seasonal.some((f) => statusOf(f, m) === 2),
      `${m}월 절정 없음`,
    );
  }
});
