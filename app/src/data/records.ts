// 인증 확정 흐름 (F-REC-03, ARCHITECTURE 4장): 칸 읽기 → 정책 검사 → 씰 계산 → commit_record.
import { supabase } from "./supabase";
import { today } from "./today";
import type { Food } from "../domain/food";
import { checkRecord } from "../domain/recordPolicy";
import { computeGain, EMPTY_CELL, type Cell, type Gain, type Route } from "../domain/seal";
import { nextStreak } from "../domain/streak";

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

  const cell = (await getCells(year))[food.id] ?? EMPTY_CELL;
  const { gained } = computeGain(food, month, cell, "photo", route);
  const { data: me, error: pe } = await supabase
    .from("profiles")
    .select("last_record_week,streak_weeks")
    .single();
  if (pe) return { ok: false, code: "UNAUTHENTICATED" };
  const streak = nextStreak(me.last_record_week, me.streak_weeks, day);

  const { error } = await supabase.rpc("commit_record", {
    p_food_id: food.id,
    p_route: route,
    p_method: "photo",
    p_album_year: year,
    p_app_month: day.slice(0, 7),
    p_gained: gained,
    p_record_week: streak.week,
    p_streak_weeks: streak.streak,
  });
  if (error) {
    const code = error.message.match(/[A-Z_]{6,}/)?.[0] ?? "NETWORK";
    return { ok: false, code };
  }
  return { ok: true, gained };
}
