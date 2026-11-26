// OCR 텍스트 → 가게명·결제일시. 순수 함수 (RN·Supabase 의존 없음, ARCHITECTURE 3장).
// shortcut: 정규식·휴리스틱만 쓴다. 합격선(ADR-0006)을 못 넘으면 규칙을 늘리지 말고 대안(서버 비전)을 시험한다.

export type ParsedReceipt = {
  store: string | null;
  paidAt: string | null; // "YYYY-MM-DD" 또는 "YYYY-MM-DD HH:mm"
};

const STORE_LABEL = /(상호|매장명|가맹점명|가맹점|점포명)\s*[:：]?\s*(.+)/;
// 가게명 후보에서 빼는 줄: 영수증 머리말·결제 정보 키워드
const NOT_STORE =
  /(영수증|전표|고객|신용|승인|카드|사업자|전화|tel|대표|주소|거래|판매|매출|포스|pos|합계|금액|부가세|현금|일시|단말)/i;

const pad = (n: string) => n.padStart(2, "0");

export function parseDate(text: string): string | null {
  const m = text.match(/(20\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
  if (!m) return null;
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  // 날짜 바로 뒤(같은 줄 안)에 시각이 있으면 붙인다
  const after = text.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 20);
  const t = after.match(/(\d{1,2})\s*:\s*(\d{2})/);
  return t ? `${date} ${pad(t[1])}:${t[2]}` : date;
}

export function parseStore(text: string): string | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    const m = line.match(STORE_LABEL);
    if (m && m[2].trim().length >= 2) return m[2].trim();
  }
  // 라벨이 없으면 윗부분(8줄)에서 한글이 있고 숫자가 적고 키워드가 없는 첫 줄
  for (const line of lines.slice(0, 8)) {
    const hangul = (line.match(/[가-힣]/g) ?? []).length;
    const digits = (line.match(/\d/g) ?? []).length;
    if (hangul >= 2 && digits <= 3 && !NOT_STORE.test(line)) return line;
  }
  return null;
}

export function parseReceipt(text: string): ParsedReceipt {
  return { store: parseStore(text), paidAt: parseDate(text) };
}
