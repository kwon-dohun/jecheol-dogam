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

test("가상 OCR 60건 회귀: 가게명·결제일 모두 맞은 것 90% 이상 (fixtures/receipts.json)", async () => {
  const { readFileSync } = await import("node:fs");
  const data: { text: string; expected: { store: string | null; paidAt: string | null } }[] = JSON.parse(
    readFileSync(new URL("./fixtures/receipts.json", import.meta.url), "utf8"),
  );
  const norm = (s: string | null) => (s ?? "").replace(/[^0-9a-zA-Z가-힣]/g, "");
  const ok = data.filter(({ text, expected }) => {
    const p = parseReceipt(text);
    const store = norm(p.store) === norm(expected.store);
    const date = (p.paidAt?.slice(0, 10) ?? null) === (expected.paidAt?.slice(0, 10) ?? null);
    return store && date;
  }).length;
  assert.ok(ok >= Math.ceil(data.length * 0.9), `${ok}/${data.length}`);
});

test("자모 합치기와 OCR 숫자 혼동", () => {
  assert.equal(parseReceipt("■홈플러스 동대구ㅈㅓㅁ■\n일시 2O26.lO.08").store, "홈플러스 동대구점");
  assert.equal(parseDate("일시 2O26.lO.08"), "2026-10-08");
  assert.equal(parseDate("주문일시 2026년 2월 8일 오후 I:O9"), "2026-02-08 13:09");
  assert.equal(parseDate("11/2l/2O26l7:O8:O9"), "2026-11-21 17:08");
  assert.equal(parseDate("03/11/06"), null); // 연도가 모호하면 못 읽은 것으로
});
