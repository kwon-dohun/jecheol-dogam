// 제철 데이터 규칙 (F-HOME-01, F-DISH-01, P-DATA-01). 순수 함수.

export type Status = 0 | 1 | 2 | 3; // 시즌 아님 / 곧 시작 / 절정 / 막바지
export type Category = "fruit" | "veg" | "fish" | "seafood" | "regional";

export type Food = {
  id: string;
  name: string;
  type: "seasonal" | "regional";
  category: Category;
  seasonByMonth: number[]; // 12칸, 1월부터
  easyToBuy: boolean;
  intro?: string;
  originsText?: string;
  image?: string;
  dogamSeason?: string;
  howToPick?: string[];
  howToStore?: string;
  safetyNote?: "cook" | "raw-caution" | null;
};

export type SealState = { normal: boolean; holo: boolean; gold: boolean };

export const statusOf = (food: Food, month: number) => food.seasonByMonth[month - 1] as Status;

// 원형(12월 다음 1월)으로 이어지는 달 묶음. pred를 만족하는 달의 [시작, 끝] 목록.
function runs(food: Food, pred: (s: number) => boolean): [number, number][] {
  const on = food.seasonByMonth.map(pred);
  if (on.every(Boolean)) return [[1, 12]];
  const out: [number, number][] = [];
  for (let i = 0; i < 12; i++) {
    // 앞 달이 꺼져 있고 이 달이 켜져 있으면 묶음 시작
    if (on[i] && !on[(i + 11) % 12]) {
      let j = i;
      while (on[(j + 1) % 12]) j = (j + 1) % 12;
      out.push([i + 1, j + 1]);
    }
  }
  return out.sort((a, b) => a[0] - b[0]);
}

export function seasonSummary(food: Food): string {
  const season = runs(food, (s) => s > 0)
    .map(([a, b]) => (a === b ? `${a}월` : `${a}월~${b}월`))
    .join(", ");
  const peak = runs(food, (s) => s === 2)
    .map(([a, b]) => (a === b ? `${a}월` : `${a}~${b}월`))
    .join(", ");
  return peak ? `${season} 제철 · ${peak}이 제일 맛있어요` : `${season} 제철`;
}

type Ymd = { y: number; m: number; d: number };

// 막바지 D-day: 이 달이 속한 제철 묶음의 끝 달 말일까지 남은 날 수.
export function daysLeft(food: Food, date: Ymd): number {
  const run = runs(food, (s) => s > 0).find(([a, b]) =>
    a <= b ? date.m >= a && date.m <= b : date.m >= a || date.m <= b,
  );
  if (!run) return 0;
  const end = run[1];
  const endYear = end < date.m ? date.y + 1 : date.y;
  const lastDay = Date.UTC(endYear, end, 0); // end월의 말일
  return Math.round((lastDay - Date.UTC(date.y, date.m - 1, date.d)) / 86400000);
}

// 홈 그리드 정렬 (F-HOME-01 처리 4): ① 절정·홀로그램 미획득 ② 막바지 ③ 찜 ④ 나머지 ⑤ 3단계 다 모음. 같은 그룹은 이름순.
export function homeGrid(
  foods: Food[],
  month: number,
  opts: { hidden?: string[]; favorites?: string[]; cells?: Record<string, SealState> } = {},
): Food[] {
  const group = (f: Food) => {
    const c = opts.cells?.[f.id];
    const s = statusOf(f, month);
    if (c?.normal && c.holo && c.gold) return 5;
    if (s === 2 && !c?.holo) return 1;
    if (s === 3) return 2;
    if (opts.favorites?.includes(f.id)) return 3;
    return 4;
  };
  return foods
    .filter((f) => f.type === "seasonal" && statusOf(f, month) > 0 && !opts.hidden?.includes(f.category))
    .sort((a, b) => group(a) - group(b) || a.name.localeCompare(b.name, "ko"));
}

// 받침이 있으면 "은", 없으면 "는"
const topic = (name: string) => {
  const c = name.charCodeAt(name.length - 1) - 0xac00;
  return c >= 0 && c < 11172 && c % 28 !== 0 ? `${name}은` : `${name}는`;
};

// 제철이 한마디 (F-HOME-01 처리 2). foods는 이미 그 달 제철만 정렬된 homeGrid 결과.
// shortcut: "작년 이맘때" 문장은 아직 없다. 작년 기록 조회를 붙일 때 맨 앞 분기로 추가한다.
export function homeLine(foods: Food[], date: Ymd, firstUser: boolean): string {
  if (!foods.length) return "이번 달 제철을 골라 보세요!";
  if (firstUser) {
    const pick =
      foods.find((f) => statusOf(f, date.m) === 2 && f.easyToBuy) ??
      foods.find((f) => statusOf(f, date.m) === 2) ??
      foods[0];
    return `반가워요! ${pick.name} 제철이 한창일 때 오셨네요`;
  }
  const late = foods
    .filter((f) => statusOf(f, date.m) === 3)
    .map((f) => ({ f, d: daysLeft(f, date) }))
    .sort((a, b) => a.d - b.d)[0];
  if (late)
    return late.d === 0
      ? `${topic(late.f.name)} 오늘이 마지막이에요!`
      : `${topic(late.f.name)} ${late.d}일 뒤면 끝나요. 놓치면 내년이에요!`;
  const peak = foods.find((f) => statusOf(f, date.m) === 2) ?? foods[0];
  return `${topic(peak.name)} 지금이 제일 맛있어요!`;
}
