// 인증 가능 여부 (P-REC-01, F-REC-02 처리 3~5, F-REC-03). 순수 함수. null이면 통과.
import { statusOf, type Food } from "./food.ts";
import type { Method, Route } from "./seal.ts";

export type RejectCode = "NOT_IN_SEASON" | "ROUTE_NOT_ALLOWED" | "DATE_EXPIRED";

const MAX_DAYS = 30;
const dayNumber = (iso: string) =>
  Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000;

export function checkRecord(r: {
  food: Food;
  method: Method;
  route: Route;
  month: number; // 영수증이면 결제일의 달, 사진이면 기준 날짜의 달
  today: string; // YYYY-MM-DD
  paidAt?: string; // 영수증 결제일 YYYY-MM-DD
  simulated?: boolean; // 개발 빌드 시연 모드: 날짜 검사 생략
}): RejectCode | null {
  if (r.method === "photo" && r.route === "visit") return "ROUTE_NOT_ALLOWED";
  if (r.food.type === "regional" && r.route !== "visit" && r.route !== "online") return "ROUTE_NOT_ALLOWED";
  if (r.food.type === "seasonal" && statusOf(r.food, r.month) === 0) return "NOT_IN_SEASON";
  if (r.method === "receipt" && !r.simulated) {
    if (!r.paidAt) return "DATE_EXPIRED";
    const age = dayNumber(r.today) - dayNumber(r.paidAt);
    if (age < 0 || age > MAX_DAYS) return "DATE_EXPIRED";
  }
  // shortcut: 산지 방문 주소 확인(REGION_MISMATCH)은 아직 없다. foods.origins 키가 생기면(영수증 OCR 이후) 추가한다.
  return null;
}
