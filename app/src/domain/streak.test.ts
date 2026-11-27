import { test } from "node:test";
import assert from "node:assert/strict";
import { isoWeek, nextStreak } from "./streak.ts";

test("ISO 주: 2027-01-01(금)은 2026-W53, 2027-01-04(월)는 2027-W01", () => {
  assert.equal(isoWeek("2027-01-01"), "2026-W53");
  assert.equal(isoWeek("2027-01-04"), "2027-W01");
  assert.equal(isoWeek("2026-11-27"), "2026-W48");
});

test("F-DOGAM-02 연속 주: 같은 주는 그대로, 바로 다음 주는 +1, 한 주라도 비면 1부터", () => {
  assert.deepEqual(nextStreak(null, 0, "2027-01-20"), { week: "2027-W03", streak: 1 });
  assert.deepEqual(nextStreak("2027-W03", 1, "2027-01-21"), { week: "2027-W03", streak: 1 });
  assert.deepEqual(nextStreak("2027-W03", 1, "2027-01-25"), { week: "2027-W04", streak: 2 });
  assert.deepEqual(nextStreak("2027-W02", 5, "2027-01-25"), { week: "2027-W04", streak: 1 });
  assert.deepEqual(nextStreak("2026-W53", 3, "2027-01-04"), { week: "2027-W01", streak: 4 }); // 해 넘김
});
