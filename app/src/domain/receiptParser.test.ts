// 실행: node --test src/domain/receiptParser.test.ts  (Node 24는 TS를 바로 실행한다)
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReceipt, parseDate } from "./receiptParser.ts";

test("라벨이 있는 영수증", () => {
  const r = parseReceipt(
    "[영수증]\n상호: 홍길동 청과\n사업자번호 123-45-67890\n거래일시 2026-11-20 14:35:02\n합계 12,000",
  );
  assert.deepEqual(r, { store: "홍길동 청과", paidAt: "2026-11-20 14:35" });
});

test("라벨이 없으면 윗줄에서 가게명", () => {
  const r = parseReceipt("산지직송수산\n전화 02-123-4567\n2026.11.05 18:02\n굴 1kg");
  assert.equal(r.store, "산지직송수산");
  assert.equal(r.paidAt, "2026-11-05 18:02");
});

test("한국어 날짜 표기, 시각 없음", () => {
  assert.equal(parseDate("결제 2026년 3월 7일"), "2026-03-07");
});

test("날짜 없음·말이 안 되는 날짜는 null", () => {
  assert.equal(parseDate("합계 12,000원"), null);
  assert.equal(parseDate("2026-13-40"), null);
});
