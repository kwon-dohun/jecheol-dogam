// OCR 텍스트 → 가게명·결제일시. 순수 함수 (RN·Supabase 의존 없음, ARCHITECTURE 3장).
// shortcut: 정규식·휴리스틱만 쓴다. 합격선(ADR-0006)을 못 넘으면 규칙을 늘리지 말고 대안(서버 비전)을 시험한다.
// 측정: (app) node ../tools/measure_parser.ts -v  — 가상 OCR 60건(fixtures/receipts.json). 실제 영수증 측정은 따로 한다.

export type ParsedReceipt = {
  store: string | null;
  paidAt: string | null; // "YYYY-MM-DD" 또는 "YYYY-MM-DD HH:mm"
};

const STORE_LABEL = /(상호명?|가게명|매장명|가맹점명|가맹점|점포명)\s*[:：]?\s*(.+)/;
// 가게명 후보에서 빼는 줄: 영수증 머리말·결제·주문 정보 키워드
const NOT_STORE =
  /(영수증|전표|고객|신용|승인|카드|사업자|전화|tel|대표|주소|거래|판매|매출|포스|pos|합계|금액|부가세|현금|일시|단말|주문|배달|배송|결제|테이블|옵션|상품|수량|단가)/i;
const ADDRESS = /(시|도|군|구)\s*\S*(로|길)\s*\d/; // "고양시 해안로 196"
const ITEM = /\d\s*(개|입|kg|g|L|원)/i; // "우유 1L / 2개"

const pad = (n: string | number) => String(n).padStart(2, "0");

// 숫자 덩어리 안에서만 O→0, I·l·|→1 (OCR이 자주 헷갈린다). 일반 단어는 건드리지 않는다.
const fixDigits = (s: string) =>
  s.replace(/[0-9OoIl|.:/-]{2,}/g, (tok) =>
    /\d/.test(tok) ? tok.replace(/[Oo]/g, "0").replace(/[Il|]/g, "1") : tok,
  );

// 떨어진 자모를 음절로 합친다 (ㅈㅓㅁ → 점)
const L = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const V = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
const T = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
export function composeJamo(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const l = L.indexOf(s[i]);
    const v = i + 1 < s.length ? V.indexOf(s[i + 1]) : -1;
    if (l < 0 || v < 0) {
      out += s[i];
      continue;
    }
    // 받침: 다음 글자가 자음이고 그 뒤가 모음이 아니면
    const t = i + 2 < s.length ? T.indexOf(s[i + 2]) : -1;
    const tFinal = t > 0 && !(i + 3 < s.length && V.includes(s[i + 3]));
    out += String.fromCharCode(0xac00 + (l * 21 + v) * 28 + (tFinal ? t : 0));
    i += tFinal ? 2 : 1;
  }
  return out;
}

const clean = (s: string) => composeJamo(fixDigits(s));

export function parseDate(raw: string): string | null {
  const text = clean(raw);
  const forms: [RegExp, (m: RegExpMatchArray) => [number, number, number]][] = [
    [/(20\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/, (m) => [+m[1], +m[2], +m[3]]],
    [/(\d{1,2})\/(\d{1,2})\/(20\d{2})/, (m) => [+m[3], +m[1], +m[2]]], // 11/20/2026
    [/(?<!\d)(\d{2})[./-](\d{1,2})[./-](\d{1,2})(?!\d)/, (m) => [2000 + +m[1], +m[2], +m[3]]], // 26/11/20
  ];
  for (const [re, pick] of forms) {
    const m = text.match(re);
    if (!m) continue;
    const [y, mo, d] = pick(m);
    // 두 자리 연도가 2020년 이전이면 다른 숫자(DD/MM/YY 등)로 본다. 인증은 최근 30일 영수증만 받는다.
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 2020) continue;
    const date = `${y}-${pad(mo)}-${pad(d)}`;
    // 날짜 바로 뒤에 시각이 있으면 붙인다 (오전·오후, AM·PM 반영)
    const after = text.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 25);
    const t = after.match(/(오전|오후|AM|PM)?\s*(\d{1,2})\s*:\s*(\d{2})/i);
    if (!t) return date;
    let h = +t[2];
    const ampm = t[1]?.toUpperCase();
    if ((ampm === "오후" || ampm === "PM") && h < 12) h += 12;
    if ((ampm === "오전" || ampm === "AM") && h === 12) h = 0;
    return h < 24 ? `${date} ${pad(h)}:${t[3]}` : date;
  }
  return null;
}

// 앞뒤 장식 문자([ ], ***, ==, <>, ■)를 떼고 공백을 하나로
const trimDeco = (s: string) =>
  s
    .replace(/^[^0-9A-Za-z가-힣?]+|[^0-9A-Za-z가-힣?]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
// 읽다 만 글자(?, 남은 자모)가 있으면 못 읽은 것으로 본다
const unreadable = (s: string) => /[?ㄱ-ㅎㅏ-ㅣ]/.test(s);

export function parseStore(raw: string): string | null {
  const lines = clean(raw)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    const m = line.match(STORE_LABEL);
    const name = m && trimDeco(m[2]);
    if (name && name.length >= 2 && !unreadable(name)) return name;
  }
  // 라벨이 없으면 윗부분(8줄)에서 한글이 있고 숫자가 적고 머리말·주소·상품 줄이 아닌 첫 줄
  for (const line of lines.slice(0, 8)) {
    const name = trimDeco(line);
    const hangul = (name.match(/[가-힣]/g) ?? []).length;
    const digits = (name.match(/\d/g) ?? []).length;
    const solid = name.replace(/\s/g, ""); // "영 수 증"처럼 띄어 쓴 머리말도 거른다
    if (hangul < 2 || digits > 3 || NOT_STORE.test(solid) || ADDRESS.test(name) || ITEM.test(name)) continue;
    if (unreadable(name)) continue;
    return name;
  }
  return null;
}

export function parseReceipt(text: string): ParsedReceipt {
  return { store: parseStore(text), paidAt: parseDate(text) };
}
