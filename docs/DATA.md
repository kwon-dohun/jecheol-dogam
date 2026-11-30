# 데이터 모델 · 보안 규칙 · 내부 API — 제철도감

> 입력: docs/SPEC.md, docs/POLICY.md · 아키텍처: docs/ARCHITECTURE.md · 결정 이유: docs/adr/
> 스택은 Expo(TypeScript) + Supabase(Auth, Postgres+RLS)다 (ADR-0006). 서버 로직은 `commit_record` RPC와 `delete-account` 함수뿐이고, 도메인 규칙은 앱 안의 순수 TypeScript 모듈이다.
> 작성일: 2026-11-10 · 개정 2026-11-11 (컨셉 v8·v9: XP·티어 폐지 → 연도별 앨범·씰 단계·도장, 뱃지 3종, 찜·숨기기, 레시피·트렌드 내장 데이터) · **개정 2026-11-27 (Firestore → Postgres+RLS, 레시피 범위 밖, 파일 경로 `assets/` → `data/`)** · 상태: 초안

## 1. 데이터 구성

### 1-1. 앱 내장 데이터 (DB에 올리지 않음, ADR-0003)
`data/foods.json` — 제철 음식 데이터. 앱 업데이트 또는 EAS Update로 바뀐다. **`tools/build_foods.py`가 `design/season-data.md`·`food-roster-v2.md`·`asset-map.md`에서 생성한다** (JSON을 손으로 고치지 않는다). 2026-11-27 v1에 들어간 필드: id, name, aliases, type, category, seasonByMonth, dogamSeason, originsText, intro, easyToBuy, sourceGrade, image. 2026-11-30 추가: howToPick, howToStore, safetyNote (`design/food-content.json`, 근거 미확인 초안 — `design/food-content.md`). 나머지 필드(origins 키, affiliate)는 그 기능을 만들 때 추가한다.

| 필드 | 타입 | 설명 |
|---|---|---|
| schemaVersion | int | 데이터 버전 (P-DATA-01) |
| foods[].id | string | 음식 ID (예: `bomdong`). 문서·기록에서 foodId로 참조 |
| foods[].name | string | 표시 이름 |
| foods[].aliases | string[] | 영수증 품목 매칭용 별칭 (예: `봄동겉절이`) |
| foods[].type | `seasonal` / `regional` | 제철 음식 / 지역 음식 |
| foods[].category | `fruit` `veg` `fish` `seafood` `regional` | 음식 종류 (숨기기 단위, P-PREF-01) |
| foods[].seasonByMonth | int[12] | 1~12월 상태 0/1/2/3 (`design/season-data.md`). 지역 음식은 전부 0 |
| foods[].dogamSeason | `spring` `summer` `autumn` `winter` `region` | 앨범 탭 |
| foods[].originsText | string | 이름난 산지 표시용 문장 (명단 그대로, 예: `통영·거제`). 상세 화면에 씀 |
| foods[].origins | {region, why}[] | 이름난 산지. `region`은 `시도 시군구`. **산지 방문 판정(REGION_MISMATCH)을 만들 때 추가** (영수증 OCR 이후) |
| foods[].image | string | 캐릭터 그림 파일명 (`assets/png/<image>.png`) |
| foods[].intro | string | 한 줄 소개 |
| foods[].howToPick | string[3] | 고르는 법 |
| foods[].recipeIds | string[] | 레시피 ID. **이번 범위 밖(ADR-0006): 빈 배열로 둔다** |
| foods[].easyToBuy | boolean | 첫 씰 추천 후보 (마트·편의점에서 쉽게 사는 것) |
| foods[].safetyNote | `cook` / `raw-caution` / null | 레시피 안전 문구 종류 (P-SAFE-01) |
| foods[].sourceGrade | `A` / `B` | 제철 범위 출처 등급 |
| foods[].affiliate | {originUrl?, label} | 산지 주문 제휴 링크 (없으면 목업) |

`data/recipes.json` — 레시피. **이번 범위 밖(ADR-0006): 만들지 않는다.** 인스타에서 반응을 본 뒤 필요하면 아래 형식으로 추가한다. `recipes[].id, foodId, name, minutes, level(쉬움/보통), serves, ingredients[{name, amount, main}], steps[≤5], tip, sourceUrl?, buyUrl?`. 문장은 직접 작성 (P-CONT-02).

`data/solarterms.json` — 24절기. `{year: [{name, date, desc}]}`. 연도별 날짜(하루씩 달라짐)는 한국천문연구원 역서 기준으로 넣는다.

`data/weekly.json` — 운영 데이터(P-OPS-01). `weeks[{weekStart, foodId, recipeId?, headline, evidence, source, isExample}]`. EAS Update로 바꾼다.

지역 키는 `시도 시군구`로 쓴다. "고성군"처럼 시군구 이름만으로는 중복되는 곳이 있기 때문이다 (강원 고성군, 경남 고성군).

### 1-2. Postgres (사용자 데이터, Supabase 서울)

```mermaid
erDiagram
  profiles ||--o{ records : "인증 기록"
  profiles ||--o{ album_cells : "연도별 음식 칸"
  profiles ||--o{ badges : "뱃지"
  profiles ||--o{ receipt_hashes : "영수증 해시 소유"
  profiles {
    uuid id PK "auth.users.id"
    text display_name "표시 이름 (개인정보)"
    timestamptz created_at
    boolean age_confirmed "만 14세 이상 확인"
    text[] favorites "찜한 food_id"
    text[] hidden_categories "숨긴 음식 종류"
    text last_record_week "마지막 인증 주 예 2027-W03"
    int streak_weeks "연속 주 수"
  }
  records {
    uuid id PK
    uuid user_id FK
    text food_id "foods.json 참조"
    text route "mart restaurant online visit"
    text method "receipt photo"
    text store_name "가게명 (개인정보)"
    text region "시도 시군구, 없으면 null (개인정보)"
    timestamptz paid_at "영수증 결제일, 사진이면 null"
    int album_year "기준 날짜의 연도"
    text app_month "기준 날짜의 월 예 2027-01"
    text[] gained "normal holo gold stamp 등"
    boolean simulated "개발 빌드 날짜 조정으로 만든 기록"
    timestamptz created_at
  }
  album_cells {
    uuid user_id PK_FK
    int album_year PK
    text food_id PK
    boolean normal
    boolean holo
    boolean gold
    jsonb stamps "route 별 최초 record_id와 시각"
    timestamptz updated_at
  }
  badges {
    uuid user_id PK_FK
    text badge_id PK "예 streak-4, master-gul, season-2027-winter"
    int count "마스터 반복 횟수"
    timestamptz earned_at
  }
  receipt_hashes {
    text hash PK "SHA-256 hex"
    uuid owner_id FK "auth.users, ON DELETE CASCADE"
    timestamptz created_at
  }
  launch_waitlist {
    text email PK "출시 알림 신청 (개인정보)"
    timestamptz created_at
  }
```

체크:
- 모든 표에 생성·갱신 시각이 있다 (`created_at` / `earned_at` / `updated_at`).
- 삭제 정책: 계정 삭제는 즉시 삭제(P-DEL-01). Edge Function `delete-account`가 Auth 사용자를 지우면 `ON DELETE CASCADE`로 profiles, records, album_cells, badges, receipt_hashes가 함께 지워진다 (클라이언트가 순서대로 지울 필요 없음). `launch_waitlist`는 사용자와 연결되지 않으며 본인 요청 시 수동 삭제한다.
- 🔒 컬럼은 개인정보처리방침의 수집 항목과 일치한다 (P-PRIV-01). 영수증 이미지, 인증 사진, 원문 텍스트, 상세 주소, 합계 금액 원값은 어떤 표에도 없다.
- 씰 진행도(씰 수·홀로그램·금테)는 album_cells에서 계산한다. "작년 이맘때"는 records의 `app_month`로 찾는다.
- 인덱스: `records(user_id, created_at desc)`, `album_cells`는 기본키로 충분하다.
- 모든 표에 **RLS를 켠다.** 새 표는 꺼진 채로 만들어지므로 마이그레이션에서 반드시 켜고 `rls.test.ts`로 확인한다 (`STACK.md` 출시 전 1번).

### 1-3. 영수증 해시 만들기 (P-REC-01)
- 입력: `가게명 | 결제일시(분 단위) | 합계 금액`을 정규화한 문자열 (공백 제거, 숫자만 추출 등 규칙은 구현에서 고정).
- 출력: SHA-256 hex 64자 = `receipt_hashes.hash` (기본키).
- 합계 금액은 해시 입력으로만 쓰고 저장하지 않는다.

## 2. 권한 (RLS)
정책서 P-USR-01(회원/비회원), P-DEL-01(삭제), P-PRIV-01과 일치한다. 원칙은 ADR-0004를 이어받는다: **소유권과 형식만 검증하고, 일관성이 필요한 쓰기는 한 개의 RPC 함수가 맡는다** (ADR-0006).

| 표 | select | insert | update | delete |
|---|---|---|---|---|
| profiles | 본인 | 본인 (`age_confirmed = true`) | 본인, **허용 컬럼만** (`created_at` 불변) | 불가 (계정 삭제 함수가 CASCADE로) |
| records | 본인 | 불가 (RPC만) | 불가 | 불가 |
| album_cells | 본인 | 불가 (RPC만) | 불가 (RPC만, 단계는 켜기만) | 불가 |
| badges | 본인 | 불가 (RPC만) | 불가 (RPC만, count 증가만) | 불가 |
| receipt_hashes | 불가 (중복 확인은 RPC 안에서) | 불가 (RPC만) | 불가 | 불가 |
| launch_waitlist | 불가 | `join_waitlist` 함수로만 (이메일 형식·254자, 중복도 같은 응답) | 불가 | 불가 |

비회원은 어떤 사용자 데이터도 읽지 못한다. 홈·음식 상세는 앱 내장 데이터라 로그인 없이 볼 수 있다 (Q1).

```sql
-- 모든 표: RLS 켜기
alter table profiles        enable row level security;
alter table records         enable row level security;
alter table album_cells     enable row level security;
alter table badges          enable row level security;
alter table receipt_hashes  enable row level security;
alter table launch_waitlist enable row level security;

-- profiles
create policy profiles_select on profiles for select using (id = auth.uid());
create policy profiles_insert on profiles for insert with check (id = auth.uid() and age_confirmed = true);
create policy profiles_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on profiles from authenticated;
grant  update (display_name, favorites, hidden_categories) on profiles to authenticated;  -- 연속 주는 RPC만 바꾼다

-- 읽기 전용 표 (쓰기는 RPC만)
create policy records_select     on records     for select using (user_id = auth.uid());
create policy album_cells_select on album_cells for select using (user_id = auth.uid());
create policy badges_select      on badges      for select using (user_id = auth.uid());
-- receipt_hashes: 정책 없음 = 클라이언트 접근 전부 거부

-- 출시 알림: 넣기만 가능
create policy waitlist_insert on launch_waitlist for insert to anon, authenticated
  with check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');
```

- `commit_record`는 `security definer` + `set search_path = ''`이고, 사용자는 **`auth.uid()`에서만** 얻는다(인자로 받지 않음). `anon`의 실행 권한은 회수한다. 이 함수가 RLS를 우회해 쓰는 유일한 길이다.
- 중복은 `receipt_hashes`의 기본키 충돌로 막고, 함수가 이를 `DUPLICATE_RECEIPT`로 바꿔 돌려준다.
- 처음부터 위 정책을 배포한다. 정책 없이 표를 만들어 두는 기간을 두지 않는다.

## 3. API 명세

### 3-1. 서버 엔드포인트
| 이름 | 종류 | 책임 | 기능 ID |
|---|---|---|---|
| `commit_record` | Postgres RPC (한 트랜잭션) | 영수증 해시 insert(중복 시 거절) → records insert → album_cells upsert(단계는 OR로만 켜짐, 도장 병합) → profiles 연속 주 갱신 → badges upsert(count는 증가만). 입력은 클라이언트가 계산한 `gained`와 record 필드. 결과는 저장된 단계·도장·뱃지 | F-REC-02, F-REC-03 |
| `delete-account` | Edge Function | 호출자의 JWT를 확인하고 service role로 Auth 사용자를 삭제 (CASCADE로 전부 삭제). 클라이언트는 Auth 사용자를 지울 수 없어서 필요하다 | F-AUTH-02 |

RPC가 하는 최소 검증 (2026-11-27 구현 때 추가): 사진 인증이 일반 씰 외의 것을 받거나 산지 방문이면 `ROUTE_NOT_ALLOWED`, 영수증 결제일을 **서버 시각으로** 다시 확인해 `DATE_EXPIRED`(시간대 여유 1일). `simulated` 플래그는 기록에 남기기만 하고 검사를 건너뛰는 데 쓰지 않는다 (클라이언트 값이라 믿을 수 없음, T7). 그래서 개발 빌드의 날짜 조정은 화면 표시에만 영향을 주고 영수증 저장은 실제 날짜 기준이다.
2026-11-30 보강 (마이그레이션 `20261130000000_harden`, 보안 리뷰 `docs/review/2026-11-30/`): 앨범 연도·월·연속 주는 인자로 받지 않고 **서버가 한국 시각으로 계산**한다(인증한 날 기준, 결제일 기준 아님). 입력 형식·크기(음식 id 형식, `gained` 허용값, 가게명 100자, 뱃지 count 1~100)가 틀리면 `INVALID_INPUT`, 사용자별 하루 50건을 넘으면 `RATE_LIMITED`. profiles INSERT는 `id, display_name, age_confirmed`만, 출시 알림은 `join_waitlist(p_email)` 함수로만 넣는다(중복이어도 같은 응답).
씰·뱃지 계산은 클라이언트가 하고 RPC는 저장만 한다. 사용자가 자기 앨범을 조작할 수 있지만 본인 앨범에만 영향이 있다 (순위표 없음, ADR-0006). 순위표·광고 성과가 생기면 계산을 RPC 안으로 옮긴다.

### 3-2. 클라이언트 내부 모듈 (구현 지도)
도메인 규칙은 Supabase를 모르는 순수 TypeScript로 둔다 (`src/domain/`).

| 모듈 | 책임 | Supabase 의존 | 기능 ID |
|---|---|---|---|
| `foodCatalog` | foods.json 로드, 기준 달 제철 목록, 숨김 필터, 홈 정렬(무지개→막바지→찜→나머지→완료), 별칭 매칭, 달력 요약 문장 | 없음 | F-HOME-01, F-DISH-01, F-PREF-01 |
| `homeMessage` | 제철이 한마디 고르기(작년 이맘때 / 첫 사용자 / 막바지·절기), 24절기 조회 | 없음 | F-HOME-01 |
| `clock` | 기준 날짜 제공 (실제 오늘 / 개발 빌드 날짜 조정). 모든 날짜 계산은 이걸로 | 없음 | F-HOME-01 |
| `receiptOcr` | 이미지 → 텍스트 (기기 안 ML Kit) | ML Kit 패키지 | F-REC-01 |
| `receiptParser` | 텍스트 → 가게명·결제일시·합계·품목·주소(시도 시군구) | 없음 | F-REC-01 |
| `recordPolicy` | 인증 가능 여부: 방식×경로 허용표, 날짜 유효성(30일 이내 또는 제철 기간), 그 달 제철 여부, 산지 확인 (P-REC-01) | 없음 | F-REC-02, F-REC-03 |
| `sealCalculator` | 그 해 칸 상태 + 이번 인증 → 새로 받는 것(시작 씰·일반·홀로그램·도장·금테). 사진 인증은 일반 씰까지만 (P-SEAL-01, P-STAMP-01) | 없음 | F-REC-02, F-REC-03 |
| `badgeEvaluator` | 연속 주·마스터·계절 완성 판정 (P-BADGE-01) | 없음 | F-DOGAM-02 |
| `recordRepo` | 칸 상태 읽기, `commit_record` 호출, 오류 코드 변환 | supabase-js | F-REC-02, F-REC-03, F-DOGAM-01, F-DOGAM-02 |
| `albumRepo` | 연도별 앨범·뱃지·책장 조회 (캐시 포함) | supabase-js | F-DOGAM-01, F-DOGAM-02, F-ALBUM-02 |
| `prefsRepo` | 찜·숨긴 종류 저장 (비로그인은 기기 저장소, 로그인은 profiles) | 기기 저장소, supabase-js | F-FAV-01, F-PREF-01 |
| `authRepo` | 소셜 로그인(카카오·구글·Apple), 로그아웃, 재인증, 계정 삭제(`delete-account`) | Supabase Auth | F-AUTH-01, F-AUTH-02 |

### 3-3. 결과·에러 형식
앱 안에서는 도메인 결과 타입을 쓴다. 코드는 SPEC의 예외 표와 일치한다. RPC는 같은 코드 문자열을 오류 메시지로 돌려주고 `recordRepo`가 변환한다.

| code | 뜻 | 관련 기능 | 사용자 메시지 |
|---|---|---|---|
| `DUPLICATE_RECEIPT` | 같은 영수증이 이미 인정됨 | F-REC-02 | "이미 인증에 쓴 영수증이에요." |
| `DATE_EXPIRED` | 결제일이 30일 초과 또는 미래 | F-REC-02 | "30일 안에 결제한 영수증만 인증할 수 있어요." |
| `REGION_MISMATCH` | 산지 방문인데 주소가 산지 목록에 없음 | F-REC-02 | SPEC 참고 |
| `NOT_IN_SEASON` | 그 달에 제철이 아닌 음식 | F-REC-02, F-REC-03 | "○○는 ○월이 제철이 아니에요." |
| `ROUTE_NOT_ALLOWED` | 그 방식으로는 못 고르는 경로 (사진+방문) | F-REC-03 | 사진 인증은 방문을 고를 수 없어요 |
| `OCR_UNREADABLE` | 필수 필드를 못 읽음 | F-REC-01 | "영수증을 읽지 못했어요…" |
| `NETWORK` | 확정 중 네트워크 실패 | F-REC-02, F-AUTH-02 | "인터넷에 연결되면 다시 눌러 주세요." |
| `UNAUTHENTICATED` | 로그인 만료 | 전반 | "로그인이 만료됐어요." |

## 4. 외부 연동

| 서비스 | 용도 | 문서 | 상태 | 키·설정 보관 위치 |
|---|---|---|---|---|
| Supabase Auth + Postgres | 로그인, 사용자 데이터, RPC | Context7·공식 문서 | 구현 직전 확인 | 앱: `anon` 공개 키(공개돼도 RLS가 막음). `service_role`은 Edge Function 비밀값에만 |
| 소셜 로그인: 카카오, 구글, Apple | 가입·로그인 | 각 개발자 콘솔 | 방식 미정 (ARCHITECTURE 9장) | 각 콘솔의 클라이언트 ID·리디렉트 URL |
| ML Kit 한국어 텍스트 인식 (Expo용 패키지) | 영수증 OCR | 패키지 문서 | **유지 상태 미확인, PoC에서 검증** | 키 없음. 모델 번들 방식이 가능한지 PoC에서 확인 |
| EAS (Build, Submit, Update) | 빌드·제출·데이터 갱신 | Expo 문서 | 구현 직전 확인 | Expo 계정 토큰은 커밋하지 않는다 |
| Resend + 도메인 | 랜딩의 출시 알림 메일 | `STACK.md` | 출시 전 필수 | `STACK.md` 체크리스트 |

- 서버 전용 비밀(`service_role`, Expo 토큰, 키스토어)은 앱 번들과 repo에 넣지 않는다.

## 5. 보안 위협 모델

| # | 위협 | 영향 | 대응 | 남는 위험 |
|---|---|---|---|---|
| T1 | 타인의 데이터 열람·수정 | 개인정보 노출 | 모든 표 RLS, 쓰기는 `auth.uid()` 기준 RPC만, 기본 거부 | `rls.test.ts`로 계속 확인 |
| T2 | 씰·뱃지 값 조작 (클라이언트가 gained를 위조해 RPC 호출) | 씰 신뢰 저하 | RPC가 단계를 켜기만 허용, records 추가만 | **막지 못함.** 본인 앨범에만 영향 (순위표 없음). 순위표·성과 증명이 생기면 계산을 RPC로 이동 |
| T3 | 같은 영수증 재사용 | 씰·도장 파밍 | 전역 해시 기본키 | 탈퇴 후 재가입으로 재사용 가능 (ADR-0005) |
| T4 | 타인 영수증 해시 선점 (DoS)·사용 여부 오라클 | 정상 인증 거부, "그 시각 그 가게에서 쓴 사용자가 있다" 노출 | 입력(가게·분·금액)은 열거 가능한 값이라 추측이 어렵지 않다(리뷰 S-01). 선점은 계정당 하루 50건 한도로 묶는다 | 중복 응답 탐색(오라클)은 기록이 남지 않아 한도에 안 걸린다. 계정 생성을 소셜 로그인으로 묶는 것으로 수용, 남용이 보이면 Edge 앞단 제한 |
| T5 | 개인정보 유출 (영수증 이미지·텍스트) | 개인정보 노출 | 이미지·사진 서버 미전송, 인증 후 삭제, 상세 주소·합계 미저장, **로그에 OCR 텍스트를 출력하지 않는 규칙** | 기기 분실은 범위 밖 |
| T6 | 소셜 계정 탈취 | 계정 도용 | 각 제공자 인증에 위임, 삭제 시 재인증 | 제공자 계정 보안에 의존 |
| T7 | 앱 변조·날짜 조정으로 날짜 검사 우회 | 부정 인증 | 날짜 조정은 개발 빌드에서만 노출. 릴리스는 서버 시각(`now()`)과 결제일을 RPC에서 한 번 더 비교 | 변조한 앱의 OCR 값 위조는 막지 못함 (T2와 같은 수용) |
| T8 | 키 유출 | 데이터 노출·위조 | `anon` 키는 공개 전제(RLS가 방어), `service_role`은 서버에만, 키스토어·토큰 미커밋 | 키스토어 분실 시 같은 서명 재배포 불가 (Play 앱 서명 사용 검토) |
| T9 | RLS 오설정 (표 공개) | 전체 데이터 노출 | 처음부터 RLS 배포, `rls.test.ts`, Supabase advisor로 점검 | 사람의 실수 |
| T10 | 무료 한도·일시정지 | 서비스 중단 | 출시 전에는 무료지만 1주 비활성이면 정지된다(`STACK.md`). 외부 공개 전에 Pro로 올린다 | 비용 월 약 $25 (확인 필요) |
| T11 | 로그인 설정 오류 (리디렉트 URL, 서명 지문, Apple 서비스 ID) | 로그인 불가 | 릴리스 빌드로 3종 로그인을 사전 테스트 | – |
| T12 | 영수증 파싱 오류로 정상 인증 거부 | 사용 불편 | 필수 필드를 가게명·결제일시로 최소화, 실패 시 사진 인증으로 우회(일반 씰까지) | 인식률은 샘플로 측정 필요 (PoC) |
| T13 | 스토어 심사 거절 (계정 삭제, Sign in with Apple, 개인정보 항목) | 출시 지연 | 앱 안 계정 삭제(`delete-account`), 처리방침 초안 → 개인정보 포털 도구로 대조 | 규정은 제출 전에 현재 문서로 확인 |

## 6. 기능 ID ↔ 설계 매핑

| 기능 ID | 데이터 (1장) | 권한 (2장) | 서버·모듈 (3장) | 외부 연동 (4장) |
|---|---|---|---|---|
| F-AUTH-01 | profiles | profiles insert | authRepo | Supabase Auth, 소셜 로그인 |
| F-AUTH-02 | 전체 (CASCADE) | 해당 없음 (함수가 service role로) | `delete-account`, authRepo | Supabase Auth |
| F-HOME-01 | foods.json, solarterms.json, weekly.json, album_cells, records | album_cells select | foodCatalog, homeMessage, clock | 없음 |
| F-DISH-01 | foods.json, album_cells | album_cells select | foodCatalog, albumRepo | 없음 (제휴 링크는 외부 이동만) |
| F-RECIPE-01 | **이번 범위 밖** (ADR-0006) | – | – | – |
| F-FAV-01 | profiles.favorites | profiles update | prefsRepo | Supabase |
| F-PREF-01 | profiles.hidden_categories (비로그인은 기기) | profiles update | prefsRepo, foodCatalog | Supabase, 기기 저장소 |
| F-ONB-01 | 기기 플래그 | 해당 없음 | 없음 | 없음 |
| F-REC-01 | 없음 (임시 이미지만, 저장 안 함) | 해당 없음 | receiptOcr, receiptParser | ML Kit |
| F-REC-02 | records, album_cells, badges, profiles, receipt_hashes | RPC만 | recordPolicy, sealCalculator, badgeEvaluator, recordRepo, `commit_record` | Supabase |
| F-REC-03 | records, album_cells, badges, profiles | RPC만 | recordPolicy, sealCalculator, recordRepo, `commit_record` | Supabase |
| F-DOGAM-01 | album_cells, foods.json | album_cells select | albumRepo, foodCatalog | Supabase |
| F-DOGAM-02 | badges, album_cells, profiles | badges select | badgeEvaluator, `commit_record` | Supabase |
| F-ALBUM-02 | album_cells (지난 연도) | select | albumRepo | Supabase |
| F-MOCK-01~04 | 정적 화면 (데이터 없음) | 해당 없음 | 없음 | 없음 (지도 API 미사용, P-LOC-01) |
| F-NOTI-01 | v2 (푸시 토큰 저장 등은 그때 설계) | 해당 없음 | 없음 | Expo Notifications (v2) |
| (신규) 출시 알림 신청 | launch_waitlist | waitlist insert | 랜딩 폼 | Resend (확인 메일은 선택) |

모든 MVP 기능 ID가 데이터·권한·모듈 중 최소 한 곳에 매핑돼 있다. 목업과 v2 기능은 "해당 없음"으로 명시했다. 위의 "시작 씰 1장", "사진 인증은 일반 씰까지", "랜딩 출시 알림"은 SPEC에 아직 기능 ID가 없다 (SPEC 개정 때 추가).
