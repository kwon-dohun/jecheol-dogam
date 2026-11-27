// 기기 시각 기준 오늘 (YYYY-MM-DD). 날짜 계산은 전부 이 값으로 한다 (ARCHITECTURE 2장 clock).
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
