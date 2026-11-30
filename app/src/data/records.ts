// 인증 확정 흐름 (F-REC-03, ARCHITECTURE 4장): 칸 읽기 → 정책 검사 → 씰 계산 → commit_record.
import { supabase } from "./supabase";
import { today } from "./today";
import type { Food } from "../domain/food";
import { checkRecord } from "../domain/recordPolicy";
import { computeGain, EMPTY_CELL, type Cell, type Gain, type Route } from "../domain/seal";

export async function getCells(year: number): Promise<Record<string, Cell>> {
  const { data, error } = await supabase
    .from("album_cells")
    .select("food_id,normal,holo,gold,stamps")
    .eq("album_year", year);
  if (error) throw error;
  return Object.fromEntries(
    data.map((c) => [
      c.food_id,
      { normal: c.normal, holo: c.holo, gold: c.gold, stamps: Object.keys(c.stamps) as Route[] },
    ]),
  );
}

export type CommitResult = { ok: true; gained: Gain[] } | { ok: false; code: string };

// 사진 인증. 영수증 인증은 OCR을 붙일 때 같은 흐름에 method="receipt"로 추가한다.
export async function commitPhoto(food: Food, route: Route): Promise<CommitResult> {
  const day = today();
  const year = +day.slice(0, 4);
  const month = +day.slice(5, 7);
  const reject = checkRecord({ food, method: "photo", route, month, today: day });
  if (reject) return { ok: false, code: reject };

  let cells: Record<string, Cell>;
  try {
    cells = await getCells(year);
  } catch {
    return { ok: false, code: "NETWORK" }; // 오프라인 등 (리뷰 S-13): 던지면 화면 버튼이 잠긴다
  }
  const { gained } = computeGain(food, month, cells[food.id] ?? EMPTY_CELL, "photo", route);

  // 앨범 연도·월·연속 주는 서버가 한국 시각으로 정한다 (마이그레이션 20261130000000_harden)
  const { error } = await supabase.rpc("commit_record", {
    p_food_id: food.id,
    p_route: route,
    p_method: "photo",
    p_gained: gained,
  });
  if (error) {
    const code = error.message.match(/[A-Z_]{6,}/)?.[0] ?? "NETWORK";
    return { ok: false, code };
  }
  return { ok: true, gained };
}
