// 씰·도장 계산 (P-SEAL-01, P-STAMP-01, F-REC-02 처리 6, F-REC-03 처리 4). 순수 함수.
// 인증 가능 여부는 recordPolicy가 먼저 본다. 여기서는 "통과한 인증으로 무엇을 새로 받나"만 계산한다.
import { statusOf, type Food } from "./food.ts";

export type Route = "mart" | "restaurant" | "online" | "visit";
export type Method = "receipt" | "photo";
export type Gain = "normal" | "holo" | "gold" | `stamp:${Route}`;
export type Cell = { normal: boolean; holo: boolean; gold: boolean; stamps: Route[] };

export const EMPTY_CELL: Cell = { normal: false, holo: false, gold: false, stamps: [] };
const ALL_ROUTES = 4;

export function computeGain(
  food: Food,
  month: number,
  cell: Cell,
  method: Method,
  route: Route,
): { next: Cell; gained: Gain[] } {
  const next: Cell = { ...cell, stamps: [...cell.stamps] };
  const gained: Gain[] = [];

  if (!next.normal) {
    next.normal = true;
    gained.push("normal");
  }
  // 사진은 일반 씰까지만 (2026-11-27, ADR-0006)
  if (method === "photo") return { next, gained };

  if (food.type === "seasonal" && statusOf(food, month) === 2 && !next.holo) {
    next.holo = true;
    gained.push("holo");
  }
  if (!next.stamps.includes(route)) {
    next.stamps.push(route);
    gained.push(`stamp:${route}`);
  }
  const goldNow = food.type === "regional" ? route === "visit" : next.stamps.length === ALL_ROUTES;
  if (goldNow && !next.gold) {
    next.gold = true;
    gained.push("gold");
  }
  return { next, gained };
}
