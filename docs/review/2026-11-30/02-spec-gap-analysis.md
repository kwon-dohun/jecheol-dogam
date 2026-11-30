# 명세 대비 구현 갭 분석

- 기준: `docs/SPEC.md`(2026-11-27 부분 개정본) 전체와 `main` 최신 코드 (`6d38b09`). 코드는 읽기만 했고 실행하지 않았어요.
- **상태 정의**: 구현됨 = 화면·데이터·규칙이 AC를 충족 / 부분 = 일부 층만 있음(예: 규칙 함수는 있으나 화면 미연결) / 미구현 = 근거 없음 / 범위 밖 = SPEC이 v2·보류로 표시.
- **테스트 있음**은 저장소에 있는 테스트의 이름을 적었어요. "DB"는 `app/test/rls.test.ts`(로컬 Supabase 필요, CI에서는 안 돎).
- 경로는 저장소 기준이에요 (`app/src/...`).

---

## 출력 1 — 갭 표

### 회원

| 기능 ID | AC | 상태 | 근거 | 테스트 | 남은 일 |
|---|---|---|---|---|---|
| F-AUTH-01 | AC-1 (소셜 로그인 → profiles 생성) | 부분 | 개발 빌드 이메일 로그인만 `app/src/app/login.tsx:17-32`, profiles 생성 `:27`. 카카오·구글은 `:35-38,60-61`에서 영구 비활성 | DB `F-AUTH-01 만 14세 확인 없이는…` (`app/test/rls.test.ts:74`) | 소셜 3종 연결 (콘솔 등록은 도훈 작업, HANDOFF.md:9) |
| F-AUTH-01 | AC-2 (재실행 시 로그인 유지) | 구현됨 | 세션 저장 `app/src/data/supabase.ts:11`, 홈은 비로그인도 열림 `app/src/app/index.tsx:28` | 없음 | 단위 테스트는 어려움. 실기기 확인 |
| F-AUTH-01 | AC-3 (취소 안내) | 미구현 | 근거 없음 (소셜 흐름 자체가 없음) | 없음 | 소셜 연결 때 |
| F-AUTH-01 | AC-4 (체크 전 3버튼 비활성) | 부분 | 이메일 버튼은 `age` 의존 `login.tsx:84,91`. 소셜은 항상 비활성이라 형식상 충족 | 없음 | 소셜 연결 때 "체크 전 OAuth 호출 금지" 확인 (리뷰 S-12) |
| F-AUTH-01 | AC-5 (비로그인 홈 보임, 인증·도감 탭은 로그인으로) | 구현됨 | `index.tsx:28-29`, `app/src/ui/kit.tsx:100,120` | 없음 | — |
| F-AUTH-01 | AC-6 (Apple은 iOS만) | 구현됨 | `login.tsx:62` | 없음 | iOS 출시 전 Apple 연결 |
| F-AUTH-02 | AC-1~4 (로그아웃·삭제) | **미구현** | `app/src`에 `signOut`·`delete-account`·재인증 0건, `supabase/functions/` 없음, 설정 화면(S-08) 없음 | CASCADE만 DB `F-AUTH-02 AC-2 계정 삭제 → …` (`rls.test.ts:159`, 함수는 안 부름) | 설정 화면 + `delete-account` Edge Function + 서버 재인증 확인. **스토어 심사 필수** (리뷰 S-06) |

### 제철

| 기능 ID | AC | 상태 | 근거 | 테스트 | 남은 일 |
|---|---|---|---|---|---|
| F-HOME-01 | AC-1 (제철만, 절정·홀로그램 미획득 먼저) | 구현됨 | `app/src/domain/food.ts:67-84`, `index.tsx:29` | `F-HOME-01 AC-1 1월…`, `F-HOME-01 정렬…` (`food.test.ts:32,43`) | — |
| F-HOME-01 | AC-2 (6칸 + 전체 보기) | 구현됨 | `index.tsx:44-60` | 없음 | — |
| F-HOME-01 | AC-3 (첫 사용자 환영 문장 + **첫 씰 추천 카드**) | 부분 | 문장 `food.ts:96-102`, `index.tsx:31`. 추천 카드·"사기→영수증→씰" 3단계 없음 | `F-HOME-01 제철이 한마디…` (`food.test.ts:87`) | 첫 씰 추천 카드 |
| F-HOME-01 | AC-4 (작년 이맘때) | 미구현 | `food.ts:93` `shortcut` 주석 | 없음 | 지난 앨범 조회(`records.app_month`) + 문장 분기 |
| F-HOME-01 | AC-5 (숨긴 종류가 어디에도 안 나옴) | 부분 | 규칙 `food.ts:70,82`은 있으나 `index.tsx:29`가 `hidden`을 안 넘김. 트렌드 카드·첫 씰 추천도 없음 | `F-HOME-01 AC-5 숨긴 종류…` (`food.test.ts:59`, 도메인만) | 설정 화면·저장소와 연결 (F-PREF-01) |
| F-HOME-01 | AC-6 (시연 모드 꺼짐이면 날짜 칩 없음) | 구현됨(자명) | 날짜 칩·시연 모드 코드 자체가 없음. `app/src/data/today.ts:2-4`는 항상 실제 날짜 | 없음 | 개발 빌드 시연 모드(CLAUDE.md:24가 언급)는 **아직 없음** — 필요하면 `today()`에 `__DEV__` 오버라이드 |
| F-HOME-01 | (처리 3) 이번 주 뜨는 제철 카드 · 24절기 칩 | 미구현 | `data/weekly.json`·`data/solarterms.json` 없음 (`docs/DESIGN.md:84`가 "숨겼다"고 기록) | 없음 | 운영 데이터 작성 후 연결 |
| F-DISH-01 | AC-1 (달력·요약 문장) | 구현됨 | `app/src/app/dish/[id].tsx:93-115`, `food.ts:42-50` | `F-DISH-01 AC-1 봄동 달력 요약` (`food.test.ts:21`) | — |
| F-DISH-01 | AC-2 (레시피 없으면 덩어리 숨김) | 구현됨 | `[id].tsx`에 "어떻게 먹나" 덩어리 자체가 없음 (레시피 범위 밖) | 없음 | — |
| F-DISH-01 | AC-3 ([먹었어요 · 인증] → 음식 미리 선택) | 구현됨 | `[id].tsx:155-159`(`/record?food=`), `record.tsx:31-32` | 없음 | — |
| F-DISH-01 | AC-4 (제휴 표기) | 범위 밖 | 산지 주문 버튼 없음 (F-MOCK-01 v2) | — | 산지 주문 도입 시 |
| F-DISH-01 | AC-5 (없는 id → 에러 화면) | 구현됨 | `[id].tsx:46-52` | 없음 | — |
| F-DISH-01 | 처리 3 (고르는 법·산지) | 구현됨 | `[id].tsx:128-148` (`howToPick`, `originsText`) | 없음 | `howToPick`은 근거 미확인 초안 (DATA.md:10) |
| F-RECIPE-01 | AC-1~4 | 범위 밖 | ADR-0006 | — | 인스타 반응 후 |
| F-FAV-01 | AC-1·2 (찜 하트·홈 정렬) | 미구현 | 하트 UI 없음(`docs/DESIGN.md:84`). 정렬 규칙은 `food.ts:70,78`, 저장 컬럼은 `…init.sql:10` | `F-HOME-01 정렬…`이 찜 그룹을 도메인으로만 검사 | 하트 UI + `prefsRepo` (낙관적 갱신·오프라인 큐) |

### 인증

| 기능 ID | AC | 상태 | 근거 | 테스트 | 남은 일 |
|---|---|---|---|---|---|
| F-REC-01 | AC-1 (선명한 영수증 → 가게명·결제일시·합계 표시) | 부분 | 가게명·결제일시 파서 `app/src/domain/receiptParser.ts:108-110`. **합계·주소·품목은 안 뽑음.** 화면은 `/dev/ocr` PoC뿐 `app/src/app/dev/ocr.tsx` | `라벨이 있는 영수증` 등 (`receiptParser.test.ts:6-49`), 1차 60건 90% 회귀(`:28`) | S-05 확인 화면, 합계(해시용)·주소(시·군) 파서, 실제 영수증 20장 측정(합격선 14장) |
| F-REC-01 | AC-2 (영수증 아님 → 안내 + 사진 전환) | 미구현 | 근거 없음 | 없음 | 인식 실패 UI |
| F-REC-01 | AC-3 (카메라 거부 → 갤러리) | 미구현 | `ocr.tsx:55,60`에 둘 다 있으나 PoC 화면 한정 | 없음 | 인증 화면에 영수증 모드 |
| F-REC-01 | AC-4 (품목 실패해도 진행, 음식은 직접 선택) | 미구현 | 근거 없음 | 없음 | 영수증 모드 |
| F-REC-02 | AC-1 (봄동 1월 마트 → 일반+홀로그램+도장, 2/3단계) | 부분 | 규칙 `app/src/domain/seal.ts:23-37`. 영수증 경로·화면 없음 | `F-REC-02 AC-1 1월(절정)…` (`seal.test.ts:24`) | 영수증 흐름 연결 (`commitReceipt`) |
| F-REC-02 | AC-2 (같은 영수증 재인증 거절) | 부분 | DB는 `…init.sql:128-132`. 클라이언트 흐름 없음 | DB `F-REC-02 AC-2 같은 영수증은…` (`rls.test.ts:103`) | 영수증 흐름, 해시 정규화 규칙 확정(ARCHITECTURE.md:127) |
| F-REC-02 | AC-3 (같은 경로 재인증 → 변화 없음) | 부분 | `seal.ts:34-37` | `F-REC-02 AC-3 같은 경로…` (`seal.test.ts:30`) | 영수증 흐름 |
| F-REC-02 | AC-4 (도장 3칸 + 산지 → 금테) | 부분 | `seal.ts:38` | `F-REC-02 AC-4 도장 3칸…` (`seal.test.ts:37`) | **산지 판정(REGION_MISMATCH) 자체가 없음** (`recordPolicy.ts:28`), `foods.json`에 `origins` 키 없음 (DATA.md:23) |
| F-REC-02 | AC-5 (제철 아님 거절) | 구현됨 (사진 경로) | `recordPolicy.ts:22`, `records.ts:30-31`, `record.tsx:24` | `F-REC-02 AC-5 제철 아닌 달…` (`seal.test.ts:62`) | 영수증 경로에도 (결제일 달 기준) |
| F-REC-02 | AC-6 (확정 연타 → 한 번만) | 부분 | 사진 경로 `record.tsx:56`(UI 잠금뿐). 서버 멱등 키 없음 | 없음 | 멱등 키 (리뷰 S-14) |
| F-REC-02 | AC-7 (연도 넘김: 작년 금테 굴 → 올해 일반부터) | 부분 | 앨범이 `album_year`로 분리 `…init.sql:32-42`, `records.ts:9-13` | **없음** | 테스트 추가. 연말 경계 규칙에 모호한 곳이 있음 (`03-test-questions.md` Q1) |
| F-REC-02 | (처리 7·8) 한 트랜잭션 저장 + 뱃지 판정 | 부분 | RPC `…init.sql:89-161`. `p_badges` 파라미터는 있으나 `records.ts:42-51`이 보내지 않음 | DB `P-SEAL-01 단계는 켜지기만…` (`rls.test.ts:118`) | 뱃지 평가기(F-DOGAM-02) |
| F-REC-03 | AC-1 (사진 → 일반 씰만 + 안내) | 구현됨 | `seal.ts:28`, `records.ts:26-57`, 안내 문구 `record.tsx:92` | `F-REC-03 AC-1 사진 인증은…` (`seal.test.ts:49`), DB `F-REC-03 사진 인증은 서버에서도…` (`rls.test.ts:96`) | — (오프라인 버그는 리뷰 S-13) |
| F-REC-03 | AC-2 (사진 + 산지 방문 선택 막힘) | 구현됨 | UI 비활성 `record.tsx:148-153`, 규칙 `recordPolicy.ts:20`, 서버 `…init.sql:117` | `F-REC-03 AC-2 …` (`seal.test.ts:69`), DB (`rls.test.ts:99-101`) | — |
| F-REC-03 | AC-3 (갤러리 불가, 앱 카메라만) | 구현됨 | `record.tsx:51` (`launchCameraAsync`만 사용) | 없음 | — |
| F-REC-03 | AC-4 (일반 씰이 있으면 기록만) | 구현됨 | `seal.ts:23-28` | `F-REC-03 AC-4 …` (`seal.test.ts:55`) | — |

### 도감

| 기능 ID | AC | 상태 | 근거 | 테스트 | 남은 일 |
|---|---|---|---|---|---|
| F-DOGAM-01 | AC-1 (겨울 3/7장, 칸 모양) | 구현됨 | `app/src/app/album.tsx:42-44,84-100` | 없음 | 분모가 숨김 종류를 빼는지는 F-PREF-01과 같이 |
| F-DOGAM-01 | AC-2 (빈 앨범 문구 + [지금 제철 보러 가기]) | 미구현 | `album.tsx`에 빈 상태 문구·버튼 없음 | 없음 | 빈 상태 UI |
| F-DOGAM-01 | AC-3 (숨김 → 칸·분모에서 빠지고 안내 줄) | 미구현 | `album.tsx`는 `hidden` 개념 없음 | 없음 | F-PREF-01과 함께 |
| F-DOGAM-01 | AC-4 (2027 앨범은 2026 씰이 안 보임) | 구현됨 | `records.ts:9-13`(`album_year` 필터), `album.tsx:23-24` | 없음 | 도메인 테스트(연도 필터는 쿼리라 DB 테스트 필요) |
| F-DOGAM-01 | (처리 1) [뱃지] [책장] 버튼 | 미구현 | `album.tsx:2` 주석 | 없음 | F-DOGAM-02·F-ALBUM-02와 함께 |
| F-DOGAM-02 | AC-1~4 (연속·마스터·계절 완성) | **미구현** | `badgeEvaluator` 없음 (DATA.md:182). `badges` 표·RPC 파라미터만 있음 `…init.sql:44-50,155-157`. `streak.ts`는 연속 주 계산만 | `streak.test.ts:11-17` (연속 주 일부) | `badgeEvaluator` (테스트 초안 `03`에 있음), 뱃지 화면(S-14), RPC에 서버 검증 |
| F-ALBUM-02 | AC-1·2 (책장) | **미구현** | 근거 없음 | 없음 | 연도 목록 쿼리 + 읽기 전용 앨범 화면 |
| F-PREF-01 | AC-1~3 (종류 숨기기) | **미구현** | 규칙 파라미터만 `food.ts:70,82`. 설정 화면·저장(기기/계정) 없음 | `F-HOME-01 AC-5 …` (도메인만) | 설정(S-08) 화면, `prefsRepo`, 마지막 종류 보호 규칙 |
| F-ONB-01 | AC-1~3 (첫 실행 안내) | 미구현 | 근거 없음 | 없음 | S-00 4장 + 기기 플래그 |
| F-ONB-02 | AC-1 (가입 직후 환영 안내 1회) | 미구현 | 안내 없음 | 없음 | 안내 + 기기 플래그 |
| F-ONB-02 | AC-2 (가입 연도 앨범 표지에만 환영 씰) | 구현됨 | `album.tsx:27,34-38,56-61` | 없음 | `created_at` 컬럼 조작 문제 (리뷰 S-04) |
| F-ONB-02 | AC-3 (환영 씰은 집계에 안 센다) | 구현됨 | `album.tsx:41,51-53` (cells만 집계, 환영 씰은 별도 UI) | 없음 | — |

### 웹·목업·알림

| 기능 ID | AC | 상태 | 근거 | 테스트 | 남은 일 |
|---|---|---|---|---|---|
| F-LAND-01 | AC-1~4 (랜딩 신청 폼) | **미구현** | `landing/` 없음. DB 표·정책만 `…init.sql:58-61,85-86` | DB `F-LAND-01 AC-5 출시 알림…` (`rls.test.ts:149`) | Next.js 랜딩, 동의 체크박스, Turnstile, 이메일 열 길이 제한 (리뷰 S-05) |
| F-LAND-01 | AC-5 (비로그인 읽기 거부) | 구현됨 | `…init.sql:85-86` | DB (`rls.test.ts:154-155`) | — |
| F-MOCK-01 | AC-1·2 (산지 직거래 목업) | 범위 밖 (v2 목업) | 근거 없음 | — | — |
| F-MOCK-02 | AC-1·2 (지도 필터 목업) | 범위 밖 (v2 목업) | 근거 없음 | — | — |
| F-MOCK-03 | AC-1·2 (스폰서 뱃지 목업) | 범위 밖 (v2 목업) | 근거 없음 | — | — |
| F-MOCK-04 | (보류) | 범위 밖 (책장으로 대체) | — | — | — |
| F-NOTI-01 | (규칙만) | 범위 밖 (v2) | — | — | — |

### 집계

- AC 기준(범위 밖 제외 약 50개): 구현됨 20 · 부분 12 · 미구현 18 안팎. 정확한 개수보다 **미구현 덩어리**가 중요해요: ① 영수증 인증 전 과정(F-REC-01, F-REC-02의 UI) ② 뱃지·책장(F-DOGAM-02, F-ALBUM-02) ③ 찜·숨기기(F-FAV-01, F-PREF-01) ④ 계정(F-AUTH-01 소셜, F-AUTH-02) ⑤ 랜딩(F-LAND-01) ⑥ 안내(F-ONB-01).
- **스펙에 ID가 없는 것**: "시작 씰 1장", "사진은 일반 씰까지", "랜딩 출시 알림"은 DATA.md:254가 "SPEC에 아직 ID가 없다"고 했지만 지금은 F-ONB-02·F-REC-03·F-LAND-01로 들어갔어요. 이 문장은 낡았어요(문서 모순표 참고).
- **코드에는 있는데 SPEC에 없는 것**: `app/src/app/dev/ocr.tsx` (PoC, F-REC-01 비고에서만 언급), 개발 빌드 이메일 로그인(F-AUTH-01에 없음), `commit_record`의 `p_simulated` (DATA.md:167에는 있음).

---

## 출력 2 — 문서끼리 모순

두 문서의 줄을 짝지었어요. 줄 번호는 지금 저장소 기준이에요.

| # | 주제 | 문서 A | 문서 B | 어느 쪽이 맞나 / 어떻게 |
|---|---|---|---|---|
| D-01 | 테스트 도구 | `docs/ARCHITECTURE.md:101,122` "vitest" | `app/package.json:44` `node --test`, `docs/TEST.md:7` "node:test", `docs/adr/0006-expo-supabase-real-service.md:16` "vitest" | 코드가 맞음. ARCHITECTURE·ADR-0006의 vitest 문구를 node:test로 |
| D-02 | RLS 테스트 위치 | `docs/ARCHITECTURE.md:60`, `docs/TEST.md:9` `supabase/rls.test.ts` | `app/package.json:47` `node --test test/rls.test.ts`, `docs/HANDOFF.md:8` `app/test/rls.test.ts` | 코드가 맞음. 두 문서 경로 수정 |
| D-03 | 화면 폴더 | `docs/ARCHITECTURE.md:50` `app/app/` | `CLAUDE.md:6` `src/app/` (실제 `app/src/app/`) | 코드가 맞음 |
| D-04 | 모듈 이름 | `docs/ARCHITECTURE.md:52-54`, `docs/DATA.md:175-186` `foodCatalog`, `sealCalculator`, `recordRepo`, `clock` | 실제 `app/src/domain/food.ts`, `seal.ts`, `app/src/data/records.ts`, `today.ts` | 이름을 코드에 맞추거나 "구현 지도"에 별칭 표기 |
| D-05 | 로그인 수단 | `docs/IA.md:72` S-01 "구글로 시작하기" | `docs/SPEC.md:50` 3종, `adr/0006…:14` | SPEC이 맞음. IA 수정 |
| D-06 | 시연 모드 | `docs/IA.md:73,79` 홈 "시연 칩", 설정 "시연 모드(기준 날짜)", `docs/GLOSSARY.md:34` "설정에서 켜는 모드" | `docs/SPEC.md:154,5`, `docs/POLICY.md:104,139`, `docs/ARCHITECTURE.md:44` "개발 빌드 전용" | 개발 빌드 전용이 맞음(ADR-0006). IA·GLOSSARY 수정, 사용자 화면에서 제외 |
| D-07 | 시연 모드와 서버 | `docs/POLICY.md:139`, `docs/SPEC.md:332`, `app/src/domain/recordPolicy.ts:18,23` "시연이면 결제일 검사 생략" | `docs/DATA.md:167`, `…init.sql:124-125`, `app/test/rls.test.ts:112` "시연 플래그를 믿지 않음, 서버는 항상 검사" | 서버 쪽이 의도. POLICY·SPEC 문구에 "클라이언트 검사만 건너뜀, 서버는 항상 검사"를 적어야 함 |
| D-08 | 영수증 유효 기간 | `docs/POLICY.md:135` "30일 이내" | `docs/adr/0006…:25`, `docs/DATA.md:180` "30일 이내 **또는 제철 기간**", `…init.sql:125` 31일(+1일 여유) | 하나로 통일 (30일 + 시간대 여유 규칙을 문서에 명시) |
| D-09 | 해시 선점 위험 | `docs/DATA.md:221` T4, `docs/adr/0005…:19` "추측이 어려움 → 낮음" | `…init.sql:129` 클라이언트가 보낸 해시를 검증 없이 저장 (리뷰 S-01) | 코드가 문서의 가정을 안 지킴. 위험을 "상한으로 완화"로 고쳐 기록 |
| D-10 | 값이 줄지 않는다 | `docs/ARCHITECTURE.md:91` "단계를 켜기만 하므로 값이 줄어들지는 않고" | `…init.sql:153` `streak_weeks` 덮어쓰기 | 단계·뱃지만 해당. 연속 주는 줄 수 있음(리뷰 S-08) |
| D-11 | 프로필 컬럼 | `docs/DATA.md:119` "update 본인, 허용 컬럼만(`created_at` 불변)", `:142` "연속 주는 RPC만 바꾼다" | `…init.sql:72-73` INSERT에 컬럼 제한 없음 | 코드 보완 필요 (리뷰 S-04) |
| D-12 | 내장 데이터 경로 | `docs/adr/0003-bundled-food-data.md:10` `assets/foods.json` | `docs/DATA.md:10` `data/foods.json`, 실제 `app/data/foods.json` | 코드가 맞음 |
| D-13 | 낡은 공모전 문구 | `docs/SPEC.md:33` "공모전 구현 우선순위", `:133` "시연자로서", `:234` "공모전은 5개 완성", `:514` "공모전은 시연 날짜로 2026·2027 두 권 연출" | `docs/SPEC.md:5` 머리말("'시연 모드'·'공모전'은 개정으로 읽는다"), `docs/PRD.md:18` "공모전 청중은 끝났다" | 머리말이 안내하긴 하지만 본문 4곳을 지우는 편이 안전 |
| D-14 | 레시피 | `docs/SPEC.md:201,216` F-DISH-01 처리 2 "레시피 목록 0~3개", `docs/DATA.md:27` `recipeIds` | `docs/adr/0006…:20`, `docs/SPEC.md:14` "범위 밖", `app/src/app/dish/[id].tsx:2` | 본문에 "범위 밖" 표시를 추가하거나 "어떻게 먹나" 덩어리 문구 정리 |
| D-15 | 로그인 방식 확정 | `docs/ARCHITECTURE.md:118,126` "방식 미정" | `docs/POLICY.md:28` "연결 방식은 ARCHITECTURE 9장" | 둘 다 같은 미결정을 가리켜 일관은 함. HANDOFF.md:10 "미확인"과 같이 결정 필요 |
| D-16 | ID 없는 기능 | `docs/DATA.md:254` "시작 씰·사진은 일반 씰까지·랜딩 출시 알림은 SPEC에 ID가 없다" | `docs/SPEC.md:18,24,25` F-REC-03, F-ONB-02, F-LAND-01 | DATA.md 문장 삭제 |
| D-17 | 이름 | `docs/PRD.md:8` 앱 이름 "제철도감" | `app/app.json:3` "제철도감 OCR PoC", `:4,21` slug·패키지 `ocrpoc` | 코드가 낡음 (리뷰 S-10) |
| D-18 | OCR 추출 항목 | `docs/PRD.md:29` "가게명·주소·날짜·품목을 읽고" | `docs/SPEC.md:284`, `docs/POLICY.md:138` 필수는 가게명·결제일시, 품목은 선택 | SPEC이 정확. PRD 문장 조정 |
| D-19 | 화면 경로 | `docs/IA.md:70-78` route `home`, `record/confirm`, `record/result`, `onboarding`, `settings` | 실제 `app/src/app/index.tsx`, `record.tsx`(확인·결과가 한 파일), `album.tsx`, `login.tsx`, `dish/[id].tsx` | IA를 구현 기준으로 다시 맞추거나 "최종 구현 때 분리" 표기 |
| D-20 | 연도·뱃지 규칙의 모호함 | `docs/POLICY.md:185` 앨범은 "기준 날짜의 연도" | `docs/SPEC.md:333` 제철은 "결제일의 달" | 연말 영수증이 어느 해 앨범에 가는지 서로 다르게 읽힘 → `03-test-questions.md` Q1 |
| D-21 | 첫 단계 기준 | `docs/POLICY.md:116` 음식 종류 5개 중 "지역 음식" 포함 | `app/src/domain/food.ts:4` `Category`는 5개이지만 홈 그리드는 지역 제외 `:82` | 일치(참고). 숨김 단위로서 지역 음식 토글의 의미(홈에 안 나오는데 앨범만)를 SPEC F-PREF-01에 한 줄 |
| D-22 | 문서의 상태 표 | `docs/SPEC.md:10-31` 상태 열이 전부 "명세" | 실제 구현 상태는 위 표 | 상태 열을 "구현 상태"로 바꾸고 이 표를 반영 |

공모전·Firebase·Kotlin 흔적: `docs/adr/0001…`은 맨 위에 "폐기"로 표시돼 일관돼요. `docs/ARCHITECTURE.md:105`("/app-test는 Kotlin 에뮬레이터용")과 `docs/adr/0004-simple-security-rules.md:16,24` 본문(Firestore 규칙 설명)은 맨 위 개정 배너가 있지만 본문이 남아 있어 읽는 사람이 헷갈릴 수 있어요. `docs/adr/0005…:11,28`, `docs/adr/0003…:7`도 같아요 (배너로 해소된 상태).

---

## 출력 3 — Android 출시까지 남은 일 (의존 순서)

크기: S ≤ 반나절 · M 1~3일 · L 1주 이상. "막힘"은 개발자 본인이 할 수 없는 외부 작업이에요.

### 0. 지금 정해야 하는 것 (되돌릴 수 없음)
| # | 항목 | 크기 | 막힘 |
|---|---|---|---|
| 0-1 | **출시용 앱 이름·Android 패키지 이름·deep link 스킴 확정** (`app.json:3,21,52`). Play에 한 번 올린 패키지 이름은 못 바꿈 | S | — |
| 0-2 | Play Console 개발자 계정 만들기(개인) → **비공개 테스트 요건의 시계가 여기서 시작** | S | 본인 인증·등록비(금액·시점은 `05` 참고) |
| 0-3 | 비공개 테스터 12명 이상 모집 계획 시작 (14일 연속 요건) | M(기간 14일+) | 모집은 사람 의존 |

### 1. 기반 (다른 항목의 전제)
| # | 항목 | 크기 | 막힘 |
|---|---|---|---|
| 1-1 | 클라우드 Supabase 프로젝트(서울) 생성, 이메일 가입 끄기(S-03), Pro 전환 (DATA.md:227, 1주 비활성 정지) | S | 결제 수단 |
| 1-2 | 마이그레이션 보강: 입력 검증·한도·프로필 INSERT 제한·서버 날짜 계산 (리뷰 S-02, S-04, S-07, S-08) | M | — |
| 1-3 | `app.json`·`eas.json` 정리 (RECORD_AUDIO 제거, 권한 문구, `production` 프로필, `allowBackup`) (리뷰 S-10, S-11) | S | — |
| 1-4 | `/dev/ocr` 릴리스 차단 (리뷰 S-09) | S | — |
| 1-5 | 사진 인증 오류 처리 수정 (리뷰 S-13, S-15, S-16) | S | — |
| 1-6 | CI에 RLS 테스트 추가 (리뷰 S-18) | S | — |

### 2. 로그인 (클라우드 프로젝트 이후)
| # | 항목 | 크기 | 막힘 |
|---|---|---|---|
| 2-1 | 구글 로그인 연결 (Google Cloud OAuth 클라이언트, Android SHA-1 지문) | M | Google Cloud 콘솔 등록 |
| 2-2 | 카카오 로그인 연결 (카카오 개발자 앱, 키 해시) — Supabase 연동 방식 확인(ARCHITECTURE.md:126) | M | 카카오 개발자 콘솔 등록, 앱 심사 단계 여부 확인 |
| 2-3 | `delete-account` Edge Function + 설정 화면(로그아웃·계정 삭제) + 서버 재인증 확인 (리뷰 S-06) | M | — |
| 2-4 | 웹의 계정 삭제 안내 페이지(Play 필수) | S | 도메인 필요 |
| 2-5 | Apple 로그인 (iOS 출시 전, Android 출시에는 불필요) | — | 4주 수요 게이트 후 |

### 3. 핵심 기능
| # | 항목 | 크기 | 막힘 |
|---|---|---|---|
| 3-1 | **실제 영수증 20장 측정 (합격선 14장)** — 2차 데이터로 파서 개선 후 재측정 (`04`) | M | 실제 영수증 20장 수집(개인정보 가리기), 실기기 |
| 3-2 | 영수증 파서 확장: 합계(해시)·주소(시·군)·해시 정규화 규칙 고정 (ARCHITECTURE.md:127) | M | 3-1 결과 |
| 3-3 | 영수증 인증 화면(S-04 영수증 모드, S-05 확인) + 영수증 `commit_record` 연결 + 산지 판정 (`origins` 데이터 추가) | L | 3-2 |
| 3-4 | 뱃지 평가기 + RPC 서버 검증 + 뱃지 화면 (F-DOGAM-02) | M | 1-2 |
| 3-5 | 책장 (F-ALBUM-02) | M | 3-4 |
| 3-6 | 음식 종류 숨기기·찜 (F-PREF-01, F-FAV-01) + 설정 화면 | M | — |
| 3-7 | 홈: 작년 이맘때, 첫 씰 추천 카드 (F-HOME-01 AC-3·4) | S~M | 3-3 이후 데이터 쌓임 |
| 3-8 | 첫 실행 안내·환영 안내 (F-ONB-01, F-ONB-02 AC-1) | S | — |
| 3-9 | 앨범 빈 상태·숨김 안내 (F-DOGAM-01 AC-2·3) | S | 3-6 |

### 4. 웹
| # | 항목 | 크기 | 막힘 |
|---|---|---|---|
| 4-1 | 출시 알림 `join_waitlist` RPC + 랜딩(Next.js, Vercel) + 동의 체크박스 + Turnstile (리뷰 S-05) | M | 도메인, Cloudflare Turnstile 키, Resend(메일 발송 시) |

### 5. 법·스토어 문서
| # | 항목 | 크기 | 막힘 |
|---|---|---|---|
| 5-1 | 처리방침·약관 `[확인 필요]` 해소(운영자 정보, 국외 이전, 위탁) → 개인정보 포털 도구 대조 → 법률 검토 | M | 법률 검토자, 사업자 정보 |
| 5-2 | 처리방침 URL과 계정 삭제 안내 URL을 웹에 게시 | S | 4-1(도메인) |
| 5-3 | Play 스토어 등록정보·스크린샷·그래픽·데이터 안전·콘텐츠 등급·앱 액세스 입력 (`05`) | M | 개발자 계정 |
| 5-4 | 리뷰용 테스트 계정 준비 (이메일 로그인을 끄면 소셜 계정으로 줄 수밖에 없음 → 심사용 로그인 방법 결정 필요) | S | 2-1·2-2 |

### 6. 빌드·테스트·제출
| # | 항목 | 크기 | 막힘 |
|---|---|---|---|
| 6-1 | EAS 프로덕션 AAB 빌드 (targetSdk 요건은 `05` 참고) | S | Expo 계정 |
| 6-2 | 내부·비공개 테스트 트랙 업로드, 14일 연속 12명 | M(기간) | 0-3 |
| 6-3 | 실기기 전 구간 확인 (홈→상세→인증→앨범→뱃지, OCR 모델이 번들로 들어간 AAB에서) | M | 실기기 |
| 6-4 | 프로덕션 접근 신청 → 심사(보통 7일 이하, `05`) → 출시 | S | 6-2 |

### 7. 출시 후 (Android 출시를 막지는 않음)
Sentry·Amplitude·Resend 도입 시 처리방침·스토어 항목 동시 개정, iOS(TestFlight 테스터, Apple 로그인, 계정 삭제 토큰 폐기), 인스타 4주 게이트 측정.

**가장 긴 줄기**: 0-2 → 0-3 → 6-2 (14일 이상). 개발과 병렬로 먼저 시작해야 일정(HANDOFF/ADR의 1월 말)을 맞출 수 있어요.
