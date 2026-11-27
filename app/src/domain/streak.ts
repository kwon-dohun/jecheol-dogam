// 연속 주 (P-BADGE-01, F-DOGAM-02). 주는 ISO 8601(월요일 시작). 순수 함수.

const DAY = 86400000;
const utc = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));

// "YYYY-MM-DD" → "YYYY-Www"
export function isoWeek(iso: string): string {
  const t = utc(iso);
  const dow = (new Date(t).getUTCDay() + 6) % 7; // 월=0
  const thursday = t + (3 - dow) * DAY; // 그 주의 목요일이 속한 해가 ISO 연도
  const year = new Date(thursday).getUTCFullYear();
  const week = Math.floor((thursday - Date.UTC(year, 0, 1)) / (7 * DAY)) + 1;
  return `${year}-W${String(week).padStart(2, "0")}`;
}

// 이번 인증 뒤의 마지막 인증 주와 연속 주 수
export function nextStreak(lastWeek: string | null, streak: number, today: string) {
  const week = isoWeek(today);
  if (lastWeek === week) return { week, streak };
  const prevWeek = isoWeek(new Date(utc(today) - 7 * DAY).toISOString().slice(0, 10));
  return { week, streak: lastWeek === prevWeek ? streak + 1 : 1 };
}
