// 영수증 파서 인식률 측정. 실행: (app) node ../tools/measure_parser.ts [-v] [receipts-v2.json]
// 데이터: app/src/domain/fixtures/ — receipts.json(1차 60건), receipts-v2.json(2차 100건, ML Kit 흉내). 둘 다 외부 LLM이 만든 가상 텍스트라 실제 영수증 측정을 대신하지 못한다.
import { readFileSync } from "node:fs";
import { parseReceipt } from "../app/src/domain/receiptParser.ts";

type R = { id: string; kind: string; text: string; expected: { store: string | null; paidAt: string | null }; note: string };
const data: R[] = JSON.parse(readFileSync(new URL(`../app/src/domain/fixtures/${process.argv.find((a) => a.endsWith(".json")) ?? "receipts.json"}`, import.meta.url), "utf8"));
const norm = (s: string | null) => (s ?? "").replace(/[^0-9a-zA-Z가-힣ㄱ-ㅎㅏ-ㅣ]/g, "");
function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const storeOk = (got: string | null, exp: string | null, loose: boolean) => {
  if (!exp) return !got;
  if (!got) return false;
  const g = norm(got), e = norm(exp);
  if (g === e) return true;
  return loose && (g.includes(e) || e.includes(g) || lev(g, e) <= Math.max(1, Math.round(e.length * 0.2)));
};
// 결제일은 날짜 부분이 맞으면 맞음 (시각은 있으면 덤)
const dateOk = (got: string | null, exp: string | null) => (exp ? got?.slice(0, 10) === exp.slice(0, 10) : !got);

let both = 0, bothLoose = 0, st = 0, stLoose = 0, dt = 0;
const fails: string[] = [];
for (const r of data) {
  const p = parseReceipt(r.text);
  const s1 = storeOk(p.store, r.expected.store, false), s2 = storeOk(p.store, r.expected.store, true), d = dateOk(p.paidAt, r.expected.paidAt);
  st += +s1; stLoose += +s2; dt += +d; both += +(s1 && d); bothLoose += +(s2 && d);
  if (!(s2 && d)) fails.push(`${r.id} ${r.kind} | 가게 ${s2 ? "O" : "X"} "${p.store}" ← "${r.expected.store}" | 날짜 ${d ? "O" : "X"} "${p.paidAt}" ← "${r.expected.paidAt}"`);
}
const pct = (n: number) => `${n}/${data.length} (${Math.round((n / data.length) * 100)}%)`;
console.log(`가게명 정확 ${pct(st)} · 사람 기준 ${pct(stLoose)}`);
console.log(`결제일 ${pct(dt)}`);
console.log(`둘 다 맞음: 정확 ${pct(both)} · 사람 기준 ${pct(bothLoose)}   (합격선 70%)`);
if (process.argv.includes("-v")) console.log(fails.join("\n"));
