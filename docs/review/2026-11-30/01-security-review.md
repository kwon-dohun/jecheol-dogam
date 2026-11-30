# 제철도감 보안·정확성 리뷰

- 대상 커밋: `main` 최신 (`6d38b09`, 2026-11-30 기준 얕은 복제본). 저장소 파일은 수정하지 않았어요.
- 읽은 것: `supabase/migrations/20261127000000_init.sql`, `supabase/config.toml`(인증 항목만), `app/src/data/*.ts`, `app/src/domain/*.ts`와 테스트, `app/src/app/**/*.tsx`, `app/test/rls.test.ts`, `app/app.json`, `app/eas.json`, `.github/workflows/ci.yml`, 그리고 `docs/` 전체(SPEC·POLICY·DATA·ARCHITECTURE·ADR).
- **열지 않은 것**: `.env*` 전부(`app/.env.example`이 추적되는 것은 파일 목록으로만 확인).
- **실행하지 않은 것**: 아무것도 실행하지 않았어요. Docker·로컬 Supabase가 없어서 `rls.test.ts`도, 아래 테스트 초안도 돌려 보지 못했어요. 아래 SQL·재현 시나리오는 마이그레이션 코드를 읽고 추론한 것이고, 각 항목에 "확인됨(코드)" 또는 "추측"을 달았어요.
- 아래 `rls.extra.test.ts` 초안은 [tests/rls.extra.test.ts](tests/rls.extra.test.ts)에 있어요. 일부는 **지금 실패하는 게 맞는 테스트**(결함을 증명)예요.

---

## 한눈에 보는 결론

1. **ADR-0006의 "본인 앨범에만 영향" 판단은 반쪽만 성립해요.** 씰·뱃지·연속 주 조작은 정말 본인에게만 영향이 가요. 하지만 **전역 영수증 해시 표(`receipt_hashes`)와 저장 용량은 모든 사용자가 공유하는 자원**이고, `commit_record`는 둘 다 막지 않아요 (S-01, S-02). 순위표가 없어도 서비스 전체에 영향이 가요.
2. **RLS 기본기는 잘 돼 있어요.** 6개 표 모두 RLS 켜짐, 쓰기는 RPC 뿐, `security definer`는 `search_path = ''`로 잠겨 있어요. 타인의 데이터를 읽거나 쓰는 직접 경로는 못 찾았어요 ("문제없다고 판단한 것" 참고).
3. **출시를 막는 것**: 계정 삭제 미구현(S-06), `app.json`이 아직 PoC 식별자·불필요한 `RECORD_AUDIO` 권한을 가짐(S-10), `/dev/ocr`가 릴리스에 남음(S-09).
4. **지금 당장 고칠 사실 버그**: 오프라인에서 인증 버튼이 영구히 "확인하는 중이에요…"로 굳어요 (S-13).

---

## 표

| ID | 심각도 | 분류 | 파일:줄 | 문제 한 줄 |
|---|---|---|---|---|
| S-01 | 높음 | RLS·권한 / 설계 가정 | `supabase/migrations/20261127000000_init.sql:120-132` | 클라이언트가 보낸 임의 해시가 전역 표에 들어가 타인 영수증 선점(DoS)과 "누가 이 영수증을 썼나" 오라클이 가능 |
| S-02 | 높음 | commit_record 입력 검증 | `…init.sql:89-161` | 길이·범위·형식 검증과 호출 한도가 없어 저장소 용량 고갈·상태 위조 가능 |
| S-03 | 높음 | 계정·인증 설정 | `supabase/config.toml:177,222,227` (로컬 값), 클라우드 설정은 저장소에 없음 | 이메일 가입이 열려 있고 확인 메일이 꺼져 있음. 클라우드도 그렇다면 계정 무한 생성 (추측: 클라우드 설정 미확인) |
| S-04 | 중간 | 컬럼 권한 | `…init.sql:72-73, 77-78` | profiles INSERT는 컬럼 제한이 없어 `streak_weeks`·`created_at` 등을 가입 때 직접 정할 수 있음 |
| S-05 | 중간 | anon 권한 | `…init.sql:58-61, 85-86`, `app/test/rls.test.ts:152-153` | 출시 알림에서 이메일 가입 여부가 노출되고(23505) 이메일 길이 제한이 없음 |
| S-06 | 높음 | 계정 삭제 | `supabase/` 에 `functions/` 없음, 앱에 삭제·로그아웃 코드 없음 | F-AUTH-02 미구현. 스토어 요건이라 출시 차단 |
| S-07 | 중간 | 도메인 규칙 서버 미검증 | `…init.sql:116-133`, `app/src/domain/recordPolicy.ts:20-28`, `app/src/data/today.ts:2-4` | 제철·경로·산지·연도가 전부 기기 시계·클라이언트 계산에만 의존 |
| S-08 | 중간 | 정확성 | `…init.sql:153`, `app/src/domain/streak.ts:17-22` | 연속 주가 덮어쓰기라 줄어들 수 있고 문서(ARCHITECTURE.md:91)와 다름 |
| S-09 | 중간 | 릴리스 위생 | `app/src/app/dev/ocr.tsx`, `app/src/app/index.tsx:96`, `app/app.json:52` | `/dev/ocr`가 `__DEV__`로 막히지 않아 딥링크로 릴리스에서도 열림 |
| S-10 | 높음 | 릴리스·스토어 | `app/app.json:3,21,22,31-32`, `app/eas.json:5-13` | PoC 이름·패키지 ID, 불필요한 RECORD_AUDIO, release 빌드 프로필 없음 |
| S-11 | 중간 | 클라이언트 저장 | `app/src/data/supabase.ts:3,11` | 세션 토큰이 암호화 없는 SQLite에 저장. Android 백업 설정 미지정 (추측) |
| S-12 | 낮음 | 나이 확인 | `app/src/app/login.tsx:27,84-91` | `age_confirmed`는 자기 신고. 소셜 로그인 붙일 때 체크 전 호출 차단이 필요 |
| S-13 | 높음 | 클라이언트 버그 | `app/src/data/records.ts:33`, `app/src/app/record.tsx:55-66` | 오프라인에서 `getCells`가 던져 `setBusy(false)`가 실행되지 않음 → 버튼 영구 잠김 |
| S-14 | 낮음 | 경쟁 상태 | `app/src/app/record.tsx:55-58`, `…init.sql:135-137` | 동시·중복 확정 시 같은 인증이 records에 두 줄. 멱등 키 없음 |
| S-15 | 중간 | 오류 처리 | `app/src/app/record.tsx:42-46`, `app/src/app/index.tsx:25`, `app/src/app/dish/[id].tsx:43` | 빈 `catch`로 오류를 삼킴. CLAUDE.md:18 금지 우회와 충돌 |
| S-16 | 낮음 | 오류 코드 | `app/src/data/records.ts:39, 52-55` | 모든 오류가 `UNAUTHENTICATED`/`NETWORK`로 뭉개짐 |
| S-17 | 낮음 | 날짜·시간대 | `app/src/domain/recordPolicy.ts:7,23-26`, `…init.sql:125`, `docs/DATA.md:167` | 클라 30일 vs 서버 31일(+1일), `simulated`는 클라만 건너뜀. 영수증 구현 때 시간대 위험 |
| S-18 | 중간 | 테스트·CI | `.github/workflows/ci.yml:20-23`, `docs/TEST.md:9` | RLS 테스트가 CI에서 안 돎, 문서의 경로도 틀림 |
| S-19 | 낮음 | 하드닝 | `…init.sql` 전체 | TRUNCATE 등 불필요 권한 회수·길이 CHECK·statement_timeout 없음 (추측: Supabase 기본 권한) |
| S-20 | 낮음 | 지표 오염 | `…init.sql:101,136` | 클라이언트가 `simulated=true`를 아무 때나 켤 수 있어 기록이 지표에서 빠질 수 있음 |

---

## 항목별 상세

### S-01 전역 영수증 해시: 선점 DoS와 존재 오라클 — 높음

- **확인됨(코드).** `commit_record`는 `p_receipt_hash`가 NULL이 아닌지만 보고 (`…init.sql:121-123`), 그대로 `receipt_hashes`에 넣어요 (`:129`). 표의 CHECK는 64자 소문자 16진수 형식뿐이에요 (`:53`). 해시가 실제 영수증에서 나왔는지 서버가 확인할 방법이 없어요.
- **문서와 다른 점.** `docs/DATA.md:221`(T4)과 `docs/adr/0005-global-receipt-hash.md:19`는 "해시 입력이 가게명·결제 분·합계라 미리 만들기 어렵다"고 해서 위험을 "낮음, 수용"으로 뒀어요. 하지만 입력은 `가게명 | 결제일시(분) | 합계`의 **저엔트로피 조합**이에요. 편의점·프랜차이즈 상호, 한 달 안의 분 단위 시각, 100원 단위 금액이라 열거가 현실적이에요.
- **공격 시나리오 A (선점).** 공격자가 무료 계정 하나로 반복 호출해요.
  ```text
  p_method = "receipt", p_route = "mart", p_food_id = "apple",
  p_gained = [], p_paid_at = now(),
  p_receipt_hash = sha256("GS25 서교점|2026-12-03 12:34|4500")  ← 열거한 값
  ```
  이 호출이 성공하면 같은 영수증을 가진 **다른 사용자**는 `DUPLICATE_RECEIPT`를 받아요. 해시 하나당 한 번의 호출이라 비용이 낮아요. 피해자의 앨범은 안 건드리지만 정상 사용을 막아요. "본인 앨범에만 영향"이라는 전제와 달라요.
- **공격 시나리오 B (오라클).** 같은 호출이 `DUPLICATE_RECEIPT`를 돌려주면 "(상호, 분, 금액)인 영수증이 누군가에 의해 이미 쓰였다"는 사실이 드러나요. 신원은 아니에요. 다만 "그 시각 그 가게에서 그 금액을 쓴 서비스 사용자가 있다"는 개인정보에 가까운 정보예요. 처리방침의 "영수증 해시는 비식별" 설명과 어긋날 수 있어요.
- **시나리오 C (DB 유출 시).** 솔트 없는 SHA-256이라 `receipt_hashes`가 유출되면 같은 열거로 (상호, 시각, 금액)을 복원할 수 있고, `owner_id`가 같이 있으면 사용자와 연결돼요. (추측: 실제 유출은 별개 사건이지만 가명처리 판단에 필요한 사실이에요.)
- **고치는 방법.**
  1. 사용자별 일일·누적 상한을 RPC에 둬요 (아래 S-02와 같은 표 `rate_log`).
  2. 앱에 넣는 **비밀 값을 섞은 HMAC**은 앱에서 꺼낼 수 있어서 완전한 해법이 아니에요. 그래도 열거 비용을 올려요. 서버에서만 아는 pepper로 한 번 더 해시하려면 해시 입력을 서버로 보내야 하는데, 그건 "원문·합계를 서버에 보내지 않는다"는 정책과 충돌해요. 정책을 유지하려면 상한과 감시로 가요.
  3. 오라클을 줄이려면 중복일 때도 "이미 인증에 쓴 영수증" 메시지만 쓰고(지금도 그래요), **1일 시도 횟수**를 줄이는 쪽이 현실적이에요.
  4. 위험을 다시 "수용"으로 기록하려면 DATA.md T4 문장을 "추측이 어렵다"에서 "상한 N회/일로 막는다"로 바꿔요.
- **테스트 초안.** `tests/rls.extra.test.ts`의 `S-01 임의 해시를 다른 사용자가 선점할 수 있다` (현재 통과 = 결함 확인용, 고친 뒤에는 상한 초과에서 실패해야 함).

### S-02 `commit_record` 입력 검증·호출 한도 없음 — 높음

- **확인됨(코드).** 함수 인자 중 서버가 검사하는 것은 `p_method`/`p_route`/`p_gained`의 사진 규칙(`:117`)과 영수증 해시·결제일(`:120-133`)뿐이에요. 나머지는 그대로 저장해요.
  | 인자 | 막는 것 | 조작으로 망치는 것 |
  |---|---|---|
  | `p_food_id` | 없음 (표에 FK·CHECK 없음, `:17,36`) | 존재하지 않는 음식 id로 칸 무한 생성. `foods.json`에 없는 id가 앨범 집계(`album.tsx:41-43`)에선 안 보이지만 DB는 불어남 |
  | `p_album_year` | 없음 (`:24`) | `1`, `99999` 등. 지난 연도 책장(F-ALBUM-02)에 가짜 앨범 |
  | `p_app_month` | 없음 (`:25`) | 아무 문자열. "작년 이맘때" 조회 오염 |
  | `p_record_week`, `p_streak_weeks` | 없음 (`:153`) | `'9999-W99'`, `2147483647`. 연속 주 임의 값 |
  | `p_gained` | 사진일 때만 `normal` 외 금지 (`:117`) | 영수증이면 `{holo, gold, stamp:아무거나}` 전부 허용. `stamp:foo` 같은 가짜 경로 키가 `jsonb` 키로 들어감 (`:143`) → 클라이언트가 `Object.keys(stamps).length === 4`를 금테로 셈 (`seal.ts:38`, `records.ts:18`) |
  | `p_badges` | 없음 (`:155-157`) | 임의 `badge_id`와 `count`를 아무 값으로. `count` NULL이면 NOT NULL 위반으로 실패하지만, 값이 있으면 `greatest`로 계속 올라감 |
  | `p_store_name`, `p_region` | 없음 (`:21-22`) | 메가바이트 크기 문자열 |
  | `p_gained` 배열 길이 | 없음 | 수천 요소 |
- **공격 시나리오 (용량 고갈, 사진 경로만으로 가능).** 로그인한 계정 하나가 사진 인증을 반복해요. 사진 인증에는 해시가 없어서 중복 방지에 걸리지 않아요.
  ```text
  for i in 1..N:  rpc("commit_record", {
    p_food_id: `x${i}`, p_route: "mart", p_method: "photo",
    p_album_year: 2027, p_app_month: "2027-01",
    p_gained: ["normal"], p_record_week: "2027-W03", p_streak_weeks: 1,
    p_store_name: "가".repeat(1_000_000) })
  ```
  호출마다 `records` 한 줄과 `album_cells` 한 줄이 생겨요. 용량·비용은 모든 사용자가 같이 써요. `docs/DATA.md:227`(T10)은 무료 한도·정지를 "비용"으로만 봤어요. 이건 공격으로도 같은 결과가 돼요. (용량 한도 수치는 확인 못 함: 추측.)
- **"본인 앨범에만 영향" 판단.** 씰·뱃지·연속 주 값 위조만 보면 맞아요. 그러나 (a) 용량·호출량 (b) 지표 오염(`PRD.md`의 가입·재방문 지표가 DB에서 나온다면) (c) S-01은 본인 밖으로 새요. ADR-0006의 "순위표·성과 증명이 생기면 서버 검증" 조건 말고, **"공유 자원 보호"**를 별도 기준으로 추가하길 권해요.
- **고치는 방법.**
  1. 함수 앞부분에 형식 검사: `p_album_year between extract(year from now())-1 and extract(year from now())+0`(연말·시간대 여유는 ±1), `p_app_month ~ '^\d{4}-(0[1-9]|1[0-2])$'`, `p_record_week ~ '^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$'`, `p_streak_weeks between 0 and 1200`, `char_length(p_store_name) <= 100`, `array_length(p_gained,1) <= 8`, `p_gained <@ array['normal','holo','gold','stamp:mart','stamp:restaurant','stamp:online','stamp:visit']`.
  2. `p_food_id`는 허용 목록 표(`valid_foods`)나 `CHECK (food_id ~ '^[a-z_]{2,40}$')`. 33개 id는 `app/data/foods.json`에서 만들 수 있어요.
  3. `p_badges`는 서버가 계산하게 하거나, 최소한 `badge_id` 허용 형식과 `count between 1 and 100`으로 막아요.
  4. 사용자별 호출 한도: `rate_log(user_id, at)`에 넣고 `select count(*) ... where at > now() - interval '1 day'`가 N(예: 30)을 넘으면 `RATE_LIMITED`. PostgREST 앞단 제한은 Supabase Pro의 설정이나 Edge에서 따로 봐야 해요 (미확인).
  5. `records`에 `check (cardinality(gained) <= 8 and char_length(store_name) <= 100)` 같은 표 제약도 같이 둬요 (RPC를 우회하는 길은 없지만 이중 방어).
- **테스트 초안.** `tests/rls.extra.test.ts`의 `S-02a 잘못된 연도·월·주·음식 id`, `S-02b 가짜 stamp 키`, `S-02c 거대한 store_name`, `S-02d 호출 한도`. 지금은 모두 "성공해 버림"이라 `assert.ok(r.error)`가 실패해요.

### S-03 인증 설정: 이메일 가입·확인 메일 — 높음 (조건부)

- **확인됨(코드, 로컬 값).** `supabase/config.toml:177` `enable_signup = true`, `:222` `[auth.email] enable_signup = true`, `:227` `enable_confirmations = false`, `:179` 익명 로그인 꺼짐.
- **추측.** 클라우드 프로젝트 설정이 로컬 설정과 같은지는 저장소에서 알 수 없어요. 같다면 `anon` 키(앱에 공개)만으로 누구나 `auth.signUp`을 호출해 **확인 없는 이메일 계정**을 만들 수 있어요. 그러면 소셜 로그인과 만 14세 체크 UI(`login.tsx:49-58`)를 우회해요. 계정을 무한 생성할 수 있어서 S-01·S-02의 한도(사용자별)가 무력화돼요. `profiles.age_confirmed` CHECK는 아무 클라이언트나 `true`로 보낼 수 있어요 (`…init.sql:9, 72-73`).
- **고치는 방법.** 클라우드 프로젝트에서 이메일 provider를 끄고 소셜 3종만 켜요. 개발은 로컬 Supabase에서만 이메일을 써요. 가입 속도 제한 (`[auth.rate_limit]`, config.toml:198)을 클라우드에도 맞춰요. 이메일을 꼭 써야 한다면 확인 메일을 켜요.
- **테스트.** 저장소 안 테스트로는 못 잡아요. 릴리스 체크리스트에 "클라우드에서 `POST /auth/v1/signup`이 거부되는지 curl로 확인" 항목을 넣어요 (`05-play-release-package.md` 체크리스트에 포함).

### S-04 profiles INSERT에 컬럼 제한 없음 — 중간

- **확인됨(코드).** `revoke update ... grant update (display_name, favorites, hidden_categories)`(`…init.sql:77-78`)는 UPDATE에만 적용돼요. INSERT 정책은 `id = auth.uid() and age_confirmed`만 봐요 (`:72-73`).
- **재현.**
  ```ts
  await db.from("profiles").insert({
    id: me, age_confirmed: true,
    streak_weeks: 26, last_record_week: "2026-W48",
    created_at: "2020-01-01T00:00:00Z",
    favorites: ["x".repeat(1_000_000)] })
  ```
  연속 주를 26으로 시작하고(`DATA.md:142`의 "연속 주는 RPC만 바꾼다"와 다름), `created_at`을 과거로 둘 수 있어요. `album.tsx:38,56`은 `created_at` 연도로 환영 씰을 그려서 가입 연도를 마음대로 정할 수 있어요 (`DATA.md:119`의 "`created_at` 불변"과 다름).
- **고치는 방법.** (a) `grant insert (id, display_name, age_confirmed) on public.profiles to authenticated`로 INSERT도 컬럼을 제한하거나, (b) 가입 때 profiles를 **트리거**(`auth.users` insert 후)로 만들고 클라이언트 INSERT는 막아요 (b가 더 단단해요). `favorites`·`hidden_categories`에는 `CHECK (cardinality(...) <= 40)`.
- **테스트 초안.** `S-04 profiles INSERT로 streak_weeks·created_at을 정할 수 없다` (현재 실패 = 결함).

### S-05 출시 알림 표: 가입 여부 노출·길이 제한 없음 — 중간

- **확인됨(코드·테스트).** 같은 이메일을 두 번 넣으면 `23505`가 돌아와요 (`app/test/rls.test.ts:152-153`, 주석은 "앱은 이것도 같은 성공 메시지로 보인다"). 하지만 **API를 직접 부르는 사람**은 오류 코드로 가입 여부를 알 수 있어요. SPEC F-LAND-01 처리 2(`docs/SPEC.md:659`)의 "가입 여부를 노출하지 않음"은 UI에서만 지켜져요. `email` 열에는 길이 제한이 없고(`…init.sql:59`) 정책도 정규식뿐이에요 (`:85-86`). 스팸 방지(Turnstile)는 아직 없어요 (landing/ 없음).
- **고치는 방법.** 표에 대한 anon INSERT 권한을 거두고, `security definer` 함수 `join_waitlist(p_email text)`를 `insert ... on conflict do nothing`으로 만들어 항상 성공을 돌려줘요. `check (char_length(email) <= 254)`. 호출 속도 제한과 Turnstile을 함께 붙여요.
- **테스트 초안.** `S-05 중복 이메일에도 같은 응답`, `S-05 300자 이메일 거부`.

### S-06 계정 삭제 미구현 — 높음 (출시 차단)

- **확인됨(코드).** `supabase/`에는 `config.toml`과 `migrations/`뿐이고 `functions/`가 없어요. `app/src`에서 `delete-account`, `signOut`, 재인증을 찾으면 **0건**이에요. 설정 화면(S-08)도 없어요.
- **영향.** F-AUTH-02 전체(AC-1~4)가 미구현이에요. Google Play는 계정을 만들 수 있는 앱에 앱 안 삭제 경로와 웹 삭제 링크를 모두 요구해요 (조사 결과는 `05-play-release-package.md`). `commit_record` 등으로 만든 데이터는 지금은 `auth.users` 삭제 외에는 지울 방법이 없어요 (`profiles`에 DELETE 정책이 없음, `…init.sql:71-75`).
- **고치는 방법.** Edge Function `delete-account`: JWT에서 uid를 얻고 `service_role`로 `auth.admin.deleteUser(uid)`만 호출. 호출자가 보낸 uid는 쓰지 않아요 (DATA.md:165 설계와 같음). 재인증 요구는 서버에서 `last_sign_in_at`/`aal`로 확인해요 (클라이언트만 믿으면 안 됨).
- **테스트.** `rls.test.ts:159`의 CASCADE 테스트는 `admin.auth.admin.deleteUser`를 직접 불러요. **함수 자체를 부르는 테스트**를 추가해야 해요: 남의 JWT로 부르면 거부, 본인 JWT면 모든 행 삭제 (초안은 `tests/rls.extra.test.ts`의 `S-06` 항목, 함수가 생긴 뒤 실행).

### S-07 도메인 규칙의 서버 미검증 — 중간

- **확인됨(코드).** 서버는 제철(`NOT_IN_SEASON`), 지역 제한, 산지 방문 확인, 앨범 연도·월을 **전혀** 보지 않아요 (`…init.sql:116-133`). 클라이언트의 `checkRecord`(`recordPolicy.ts:20-26`)가 유일한 방어인데, 기기 시계(`today.ts:2-4`)와 클라이언트가 만든 `p_album_year`·`p_app_month`(`records.ts:27-30,44-47`)를 써요.
- **재현.** 기기 날짜를 2027-01-15로 바꾸고 사진 인증하면 1월 절정 음식의 일반 씰이 2027 앨범에 붙어요. 직접 RPC를 부르면 제철이 아닌 달·아무 연도도 가능해요. 영수증 인증이 붙으면 `p_gained = ["normal","holo","gold","stamp:visit"]` 한 번으로 금테까지 가요. 산지 확인(`REGION_MISMATCH`)은 코드에 `shortcut`으로만 있고 (`recordPolicy.ts:28`) 영수증 자체도 클라이언트 신뢰예요.
- **판단.** ADR-0006이 수용한 위험 그대로예요 (순위표 없음). 다만 "작년 이맘때"(F-HOME-01 AC-4)와 책장(F-ALBUM-02)은 이 값들을 믿고 문장을 만들어서 조작된 기록이 본인에게 엉뚱한 안내를 줘요. 최소한 **연도·월은 서버 시각과 ±1일 안**이어야 `p_album_year`, `p_app_month`가 의미를 가져요 (S-02 해법 1에 포함).
- **고치는 방법.** `p_album_year`/`p_app_month`/`p_record_week`를 서버 `now()`(KST 기준 `at time zone 'Asia/Seoul'`)로 직접 계산해 **인자를 없애요.** 기기 시계는 개발 빌드 시연용 분기에서만 쓰게 해요. 영수증은 `paid_at`의 달을 제철 판정에 쓰고 연도는 서버 기준으로 유지해요 (연말 규칙은 `03-test-questions.md` Q1).
- **테스트 초안.** `S-07 서버 시각과 크게 다른 album_year·app_month 거부`.

### S-08 연속 주 덮어쓰기 — 중간

- **확인됨(코드).** `update public.profiles set last_record_week = p_record_week, streak_weeks = p_streak_weeks`(`…init.sql:153`)는 단조 증가가 아니에요. `docs/ARCHITECTURE.md:91`은 "RPC가 단계를 켜기만(OR) 하므로 값이 줄어들지는 않고"라고 하지만 이건 `album_cells`와 `badges`만의 성질이에요.
- **재현.** (1) 정직한 클라이언트: 기기 시계가 서버보다 뒤인 상태에서 인증하면 `nextStreak`(`streak.ts:17-22`)이 `lastWeek !== prevWeek`로 보고 `streak = 1`로 되돌려요. 이미 쌓은 연속이 줄어요. (2) 조작: `p_streak_weeks=0`이나 과거 주로 덮어쓰기.
- **고치는 방법.** 연속 주 계산을 RPC 안으로 옮겨요(`last_record_week`와 서버 주 번호로). `streak_weeks`가 서버 계산이면 클라이언트는 읽기만 해요 (뱃지 평가도 서버가 같은 값을 쓰면 일관돼요).
- **테스트 초안.** `S-08 낮은 streak 값으로 덮어쓸 수 없다` (현재 실패 = 결함).

### S-09 릴리스에 남는 `/dev/ocr` — 중간

- **확인됨(코드).** `app/src/app/dev/ocr.tsx`에는 `__DEV__` 검사가 없어요 (`grep`에서 `__DEV__`는 `login.tsx:64`, `index.tsx:96` 두 곳뿐). `index.tsx:96`은 **링크만** 숨겨요. Expo Router는 파일 기반 라우팅이라 릴리스 번들에도 `/dev/ocr`가 들어가고, `app.json:52`의 스킴 `jecheol`로 `jecheol://dev/ocr`를 열면 갤러리 선택과 OCR 원문 표시 화면이 떠요.
- **영향.** CLAUDE.md:24("개발 빌드 전용 기능은 `__DEV__`로 막고 릴리스에 넣지 않는다")와 SPEC F-REC-01 비고(직접 입력 칸은 릴리스에 넣지 않는다)를 어겨요. 개인정보가 서버로 가지는 않지만 심사에서 PoC 화면이 발견될 수 있어요.
- **고치는 방법.** `app/src/app/dev/_layout.tsx`를 만들어 `if (!__DEV__) return <Redirect href="/" />`. 또는 `app.config`에서 릴리스 때 해당 파일을 제외.
- **테스트.** 단위 테스트로는 어려워요. 릴리스 빌드에서 `adb shell am start -a android.intent.action.VIEW -d jecheol://dev/ocr`가 홈으로 가는지 체크리스트로 확인해요.

### S-10 `app.json`·`eas.json`이 아직 PoC — 높음 (출시 차단)

- **확인됨(코드).**
  - `app/app.json:3` 앱 이름 `"제철도감 OCR PoC"`, `:21` 패키지 `dev.jecheol.ocrpoc`. **Play에 한 번 올린 패키지 이름은 바꿀 수 없어요.** 개발 빌드를 이 이름으로 이미 만들었으니(HANDOFF.md:15) 출시용 ID를 지금 정해야 해요.
  - `:22` `android.permission.RECORD_AUDIO`. 마이크를 쓰는 기능이 없어요. 처리방침·데이터 안전 항목과 어긋나고 심사 질문이 늘어요.
  - `:31-32` 권한 문구가 "OCR 인식률을 시험합니다"예요. 사용자에게 보이는 문구예요.
  - `app/eas.json:5-13`에는 `development` 프로필만 있어요. `production`(AAB)과 `submit`이 없어요.
- **고치는 방법.** 앱 이름·패키지 ID·권한 문구를 출시용으로, `permissions`에서 `RECORD_AUDIO` 제거(`expo-image-picker` 플러그인의 `microphonePermission: false`도), `eas.json`에 `production` 프로필(`autoIncrement`, `buildType: "app-bundle"`) 추가.

### S-11 세션 토큰 평문 저장 — 중간

- **확인됨(코드).** `app/src/data/supabase.ts:3,11`: 공식 Expo 예제대로 `expo-sqlite/localStorage`에 세션(리프레시 토큰 포함)을 저장해요. 이 저장소는 암호화되지 않아요.
- **추측.** Expo 기본 Android 템플릿은 `allowBackup`이 켜져 있어요 (`app.json`에 `android.allowBackup` 설정 없음). 백업·루팅 기기에서 토큰이 새면 계정 도용이 가능해요.
- **고치는 방법.** `android.allowBackup: false`를 `app.json`에. 더 강하게 하려면 암호화 키를 `expo-secure-store`에 두고 세션 값을 암호화해 저장하는 어댑터(Supabase 문서의 RN 안내 참고).

### S-12 만 14세 확인은 자기 신고 — 낮음

- **확인됨(코드).** `login.tsx:27`은 `age_confirmed: true`를 하드코딩해요. 지금은 체크 전엔 로그인 버튼이 비활성(`:84,91`)이라 괜찮아요. 하지만 **소셜 버튼은 영구 비활성**(`:35-38`)이라 소셜 연결 때 `age` 체크 전에 OAuth를 시작하지 않는지가 AC-4(`docs/SPEC.md:73`)를 지키는 유일한 줄이에요.
- **고치는 방법.** 소셜 로그인 연결 PR에 "체크 전 `signInWithOAuth` 호출 금지" 테스트(컴포넌트 테스트나 체크리스트)를 넣어요. DB는 자기 신고 이상을 검증할 수 없어요 (서비스 정책 수준에서 수용).

### S-13 오프라인에서 인증 버튼 영구 잠김 — 높음 (사실 버그)

- **확인됨(코드).** `records.ts:33`에서 `getCells`(`:9-21`)는 `if (error) throw error`로 던져요. `commitPhoto`는 이를 잡지 않고 `record.tsx:59`의 `await commitPhoto(...)`도 `try/catch`가 없어요. 네트워크가 끊기면 예외가 위로 올라가고 `setBusy(false)`(`record.tsx:60`)가 실행되지 않아요.
- **재현.** 비행기 모드에서 사진 인증 → "인증하기" 누름. 화면에 "확인하는 중이에요…"(`record.tsx:58`)가 남고 버튼은 `disabled`(`:178`) 그대로예요. 앱을 다시 열기 전엔 복구되지 않아요. SPEC F-REC-03 예외표(`docs/SPEC.md:404`)는 "인터넷에 연결되면 다시 눌러 주세요"를 요구해요.
- **고치는 방법.** `confirm`을 `try { ... } catch { setMsg(MSG.NETWORK) } finally { setBusy(false) }`로. `commitPhoto` 안에서도 `getCells` 실패를 `{ ok:false, code:"NETWORK" }`로 변환해요.
- **테스트 초안.** 도메인이 아니라 `records.ts`에 가깝지만 supabase를 주입 가능하게 하면 단위 테스트로 잡을 수 있어요: `app-tests-draft/records.errors.test.ts`가 `commitPhoto`가 supabase 오류에서 던지지 않고 `{ok:false}`를 돌려주는지 보는 형태예요 (먼저 `records.ts`를 의존성 주입으로 바꿔야 함).

### S-14 동시·중복 확정 — 낮음

- **확인됨(코드).** `record.tsx:56`은 `busy` 상태로 막는데 상태 갱신은 비동기라 같은 프레임의 두 번째 눌림은 이론상 통과할 수 있어요 (추측: React 18 이후 이산 이벤트는 동기 플러시라 실제로는 드물어요). 두 기기에서 동시에 인증하면 `records`에 같은 인증이 두 줄이에요 (`…init.sql:135-137`에 유일 제약 없음). `album_cells`는 OR/병합이라 값이 안 줄어요.
- **고치는 방법.** 클라이언트가 만든 `p_request_id uuid`를 `records(user_id, request_id)` 유일 키로 두고 `on conflict do nothing`. 화면에는 `useRef` 잠금.
- **SPEC 연결.** F-REC-02 AC-6 "확정 연타 → 한 번만 반영"(`docs/SPEC.md:367`)은 사진 경로에 한해 UI로만 지켜져요.

### S-15 오류를 삼키는 `catch` — 중간

- **확인됨(코드).** `record.tsx:42-46`, `index.tsx:25`, `dish/[id].tsx:43`의 `.catch(() => {})`. CLAUDE.md:18은 "에러를 `catch`로 삼키기"를 금지 우회로 못 박았어요.
- **영향.** `getCells`가 실패하면 `cells`가 `{}`로 남아 `record.tsx:71,171`이 "씰은 이미 있어요"를 못 보여 주고, 홈은 `cells === null`이라 `firstUser` 판단이 달라져요 (`index.tsx:31`).
- **고치는 방법.** 실패를 상태로 올려 "씰 상태를 불러오지 못했어요"(SPEC.md:210)를 보여 주고 린트 규칙(`no-empty-function`)을 켜요.

### S-16 오류 코드 매핑 — 낮음

- `records.ts:39`은 `profiles` 조회 실패를 전부 `UNAUTHENTICATED`로, `:52-55`는 정규식 `/[A-Z_]{6,}/`에 안 걸리는 모든 오류를 `NETWORK`로 바꿔요. RLS 거부, CHECK 위반, 서버 5xx도 "인터넷에 연결되면…"으로 보여 재시도 루프가 생겨요.
- 고치는 방법: RPC가 `raise exception using errcode = 'P0001', message = 'DUPLICATE_RECEIPT'`처럼 **고정 코드**를 쓰고(`error.code`로 구분), 모르는 오류는 `UNKNOWN`으로 분리해요.

### S-17 날짜·시간대 불일치 — 낮음

- 클라이언트 `MAX_DAYS = 30`(`recordPolicy.ts:7`, 날짜 단위, 30일 전은 통과·31일 전은 거절)과 서버 `now() - interval '31 days'`(`…init.sql:125`, 시각 단위)가 같지 않아요. 미래도 클라 "내일부터 거절"(`age < 0`), 서버 "+1일까지 허용". POLICY.md:135, ADR-0006:25("30일 이내 **또는 제철 기간**")과 DATA.md:180도 서로 달라요.
- `simulated`는 클라만 건너뛰어요 (`recordPolicy.ts:23`, DATA.md:167). 개발 빌드에서 오래된 영수증으로 끝까지 시험해도 서버가 거절해요 (`rls.test.ts:112`가 그 설계를 검증).
- **영수증 구현 때 주의 (추측).** `parseDate`는 시간대 없는 `"YYYY-MM-DD HH:mm"`을 줘요 (`receiptParser.ts:7`). 이걸 `p_paid_at timestamptz`로 보낼 때 `+09:00`을 붙이지 않으면 서버가 UTC로 읽어 9시간 어긋나서 자정 근처에 하루 오차가 나요.
- 고치는 방법: 서버가 `paid_at at time zone 'Asia/Seoul'` 기준 날짜로 `current_date(KST) - paid_date between 0 and 30`을 판정하고 클라도 같은 정의를 써요.

### S-18 RLS 테스트가 CI에 없음 — 중간

- `ci.yml:20-23`은 `lint`·`typecheck`·`test`만 돌려요. `npm run test:db`는 로컬에서만 돌고 HANDOFF.md:19는 "10개 통과"를 사람이 확인한 결과예요. 마이그레이션을 바꾸는 PR이 RLS를 깨도 CI가 못 잡아요. `docs/TEST.md:9`는 경로를 `supabase/rls.test.ts`로 적었는데 실제는 `app/test/rls.test.ts`(`package.json:47`)예요.
- 고치는 방법: CI에 `supabase/setup-cli` + `supabase start` + `npm run test:db` 단계를 추가해요 (Docker가 있는 GitHub Actions 러너에서 돌아요).

### S-19 하드닝 — 낮음

- **추측** (Supabase 기본 권한 설정에 따라). 마이그레이션이 만든 표에는 `anon`/`authenticated`에 TRUNCATE·REFERENCES·TRIGGER 권한이 기본으로 붙을 수 있어요. PostgREST는 이 동작들을 노출하지 않아 직접 위협은 아니지만 최소 권한 원칙으로 회수해요: `revoke truncate, references, trigger on all tables in schema public from anon, authenticated;`
- 또 `alter role authenticator set statement_timeout = '8s'`(Supabase 문서 확인 필요)와 열 길이 CHECK(S-02, S-04)를 같이 해요.

### S-20 `simulated` 플래그 — 낮음

- `…init.sql:101,136`: 클라이언트가 `p_simulated = true`로 아무 기록이나 표시할 수 있어요. 지표 쿼리가 `where not simulated`로 개발 기록을 뺀다면 사용자가 자기 기록을 지표에서 뺄 수 있어요 (영향은 작음). 릴리스 빌드는 항상 `false`를 보내게 하고 서버에서는 `service_role`만 `true`를 쓰게 하거나 컬럼을 없애는 쪽이 단순해요.

---

## 도메인 규칙이 SPEC·POLICY와 다른 곳 (요청 3번)

| 규칙 | 문서 | 코드 | 판정 |
|---|---|---|---|
| 일반 씰은 그 해 첫 인증 | POLICY.md:149 | `seal.ts:23-26` | 일치 |
| 홀로그램 = 절정(2) + **영수증** | POLICY.md:150 | `seal.ts:28,30-33` (사진은 `:28`에서 반환) | 일치. 테스트 `seal.test.ts:49` |
| 금테 = 도장 4칸, 지역은 방문 1회 | POLICY.md:151 | `seal.ts:38` | **부분 일치.** 4칸을 `stamps.length === 4`로 세서 `stamp:foo` 같은 가짜 키가 있으면 4칸으로 셈 (S-02) |
| 도장은 영수증으로만 | POLICY.md:163 | `seal.ts:28` | 일치 |
| 사진 + 산지 방문 불가 | POLICY.md:129-130 | `recordPolicy.ts:20`, `…init.sql:117` | 일치 (서버도) |
| 지역 음식은 방문·온라인만 | POLICY.md:134 | `recordPolicy.ts:21` | 클라만. 서버 없음 |
| 제철(상태≠0)이어야 함 | POLICY.md:133 | `recordPolicy.ts:22` | 클라만. 서버 없음 (S-07) |
| 영수증 30일 이내·미래 불가 | POLICY.md:135 | 클라 30일, 서버 31일(+1일) | **불일치 (S-17)** |
| 같은 영수증 1회 (전체) | POLICY.md:136 | `…init.sql:128-132` | 일치. 단 S-01 |
| 산지 방문은 주소가 산지 목록에 | POLICY.md:130 | `recordPolicy.ts:28` shortcut | **미구현** |
| 연속 주 ISO 월~일 | POLICY.md:174 | `streak.ts:9-14` | 일치 (테스트 `streak.test.ts:5-9`) |
| 연속 끊기면 1부터, 뱃지는 유지 | POLICY.md:178 | `streak.ts:21` | 일치. 뱃지 판정 자체가 미구현 |
| D-day = 막바지에서 마지막 날까지 | SPEC.md:152 | `food.ts:55-64` | 일치 (테스트 `food.test.ts`) |
| 앨범 연도 = 기준 날짜 연도 | POLICY.md:185 | `records.ts:28` (기기 시계) | 일치(클라). 연말에 영수증 달과 앨범 연도가 다를 때가 모호 → `03-test-questions.md` Q1 |
| 숨긴 종류는 홈에서 제외 | POLICY.md:192 | `food.ts:82`(옵션 있음), `index.tsx:29`는 `hidden`을 안 넘김 | **미구현 (화면이 연결 안 됨)** |
| 작년 이맘때 문장 | SPEC.md:146 | `food.ts:93` shortcut | **미구현** |
| 환영 씰은 저장 안 함·집계 제외 | POLICY.md:156, SPEC.md:627-628 | `album.tsx:56-61` | 일치 (가입 연도의 앨범 표지만). "1회 안내"는 없음 |

---

## 클라이언트 버그 요약 (요청 4번)

- **연타·동시**: S-14. 상태 기반 잠금 + 서버 멱등 키 없음.
- **날짜·시간대**: 기기 시계(`today.ts`)가 모든 날짜 계산의 원천이에요. 장점은 SPEC의 `clock` 모듈 방향과 같아요. 단점은 (a) 서버와 달라도 아무도 모른다 (S-07), (b) 홈이 자정을 넘겨도 `today()`를 렌더 시점에 한 번만 불러서(`index.tsx:19`) 앱을 연 채 자정이 지나면 날짜가 안 바뀌어요 (추측: 포그라운드 복귀 시 재렌더가 없으면 그대로). (c) 자정·연말: `album.tsx:25,38`처럼 `new Date(created_at).getFullYear()`는 기기 시간대를 써서 시간대가 다른 기기에서 가입 연도가 달라질 수 있어요.
- **오류 처리**: S-13, S-15, S-16.
- **`profiles` 조회에 `id` 필터가 없음** (`records.ts:35-38`, `album.tsx:34-38`). RLS가 본인 행만 보여 줘서 지금은 동작하지만 `select` 정책이 넓어지면 `.single()`이 다른 사람 행을 읽거나 오류가 나요. `.eq("id", session.user.id)`를 습관으로 해요 (낮음).
- **결과 화면이 낡은 칸을 써요**: `record.tsx:71`의 `after = { ...cell, normal: true }`는 `gained`를 반영하지 않아요. 사진 인증만 있는 지금은 문제없지만 영수증이 붙으면 `after`를 `computeGain().next`로 바꿔야 해요.

---

## `rls.test.ts`가 못 잡는 시나리오 (요청 5번)

현재 10개 테스트 (`app/test/rls.test.ts:62,74,85,96,103,112,118,126,149,159`)가 다루지 않는 것:

| 빠진 시나리오 | 왜 중요한가 | 초안 |
|---|---|---|
| `profiles` INSERT로 `streak_weeks`/`created_at` 지정 | S-04. 테스트는 UPDATE만 봄 (`:140`) | `S-04` |
| 타인 id로 `profiles` INSERT | 정책 `id = auth.uid()`의 직접 검증 | `T1b` |
| `anon`이 `commit_record` 호출 | `revoke ... from public, anon`(`…init.sql:163`)이 실제로 막는지 | `T1c` |
| `authenticated`의 DELETE (모든 표) | 정책 없음 = 거부임을 확인 | `T1d` |
| `records`/`badges` UPDATE·INSERT 직접 시도 | 테스트는 `records` INSERT와 `album_cells` UPDATE만 (`:126-147`) | `T1e` |
| `receipt_hashes` SELECT·INSERT 직접 시도 | 기본 거부의 핵심인데 간접으로만 봄 | `T1f` |
| 같은 해시를 **동시에** 두 사용자가 | 순차만 테스트 (`:103-110`). 동시성은 PK가 막지만 확인 필요 | `T-race` |
| `p_route`/`p_method` 잘못된 값 → 해시 삽입이 같이 롤백되는지 | 원자성의 반대편 (`:128-137`) | `T-atomic` |
| `commit_record`의 입력 검증 | S-02 | `S-02a-d` |
| 31일/+1일 경계 | `:112`는 40일만 | `T-date-boundary` |
| 함수 설정 (`search_path`) | 회귀로 `set search_path`가 빠지면 하이재킹 가능 | `T-searchpath` |
| waitlist 중복 응답·길이·UPDATE/DELETE | S-05 | `S-05` |
| 컬럼 권한 목록 (`has_column_privilege`) | `created_at` 등이 UPDATE 불가인지 한 번에 | `T-colpriv` |
| `delete-account` 함수 호출 | S-06 | `S-06` |
| 삭제 후 해시 재사용 | P-DEL-01이 의도한 동작을 문서화 | `T-reuse` |

CI 연결은 S-18.

---

## 문제없다고 판단한 것 (무엇을 확인했는지)

| 판단 | 근거 |
|---|---|
| 6개 표 모두 RLS 켜짐 | `…init.sql:64-69` |
| 본인 행만 SELECT, `records`/`album_cells`/`badges`는 클라이언트 쓰기 정책이 없어 거부 | `:71,80-82` (정책 없음 = 거부). 일부는 `rls.test.ts:85-94,126-147`로 확인 |
| `receipt_hashes`는 정책이 없어 클라이언트 접근 전부 거부 | `:83` |
| `profiles` UPDATE는 컬럼 3개로 제한되고 `streak_weeks` 변경이 거부됨 | `:74-78`, `rls.test.ts:140-141` |
| `commit_record`가 사용자를 인자가 아닌 `auth.uid()`로 얻음, 비로그인은 거부 | `…init.sql:110-115` |
| `security definer`에 `set search_path = ''`이고 안에서 참조하는 객체가 모두 스키마 한정(`public.`, `auth.`) | `:107`, `:129,135,139,153,155`를 한 줄씩 확인 |
| EXECUTE 권한이 `public`·`anon`에서 회수되고 `authenticated`에만 부여 | `:163-164` (직접 호출 테스트는 없음) |
| 사진 인증은 서버에서도 일반 씰까지만, 산지 방문 불가 | `:117-119`, `rls.test.ts:96-101` |
| 중복 영수증은 PK로 원자적으로 막힘, 거절 시 아무것도 안 남음 | `:53,128-132`, `rls.test.ts:103-110` |
| 서버 시각으로 결제일 확인, `simulated` 무시 | `:125`, `rls.test.ts:112-116` |
| 계정 삭제 시 모든 표가 CASCADE | `:5,17,34,46,54`, `rls.test.ts:159-174` |
| 칸의 단계는 OR로만 켜지고 첫 도장 기록이 유지됨, 뱃지 count는 증가만 | `:147-150,157`, `rls.test.ts:118-124` |
| 앱에 `service_role`·비밀 키 없음, 환경 변수는 `EXPO_PUBLIC_*` 두 개(공개 전제)뿐 | `grep service_role|secret`가 `app/src`·`app.json`·`eas.json`에서 0건, `process.env`는 `supabase.ts:8-9`뿐 |
| OCR 텍스트를 로그에 찍지 않음 | `grep console.`가 `app/src`에서 0건 (ADR-0002 준수) |
| 이메일 테스트 로그인은 UI에서 `__DEV__`로 막힘 | `login.tsx:64` (S-03은 서버 설정 문제로 별개) |
| ISO 주 계산이 해 넘김에서 맞음 | `streak.ts:9-14` 계산을 직접 따라가 확인, `streak.test.ts:5-17` |
| 표에 이미지·원문·합계·상세 주소가 없음 | `…init.sql:4-61` (DATA.md:104와 일치) |
| 비로그인은 출시 알림 읽기 불가 | `…init.sql:85-86`(SELECT 정책 없음), `rls.test.ts:154-155` |

---

## 권장 순서

1. **지금**: S-13(버그), S-10(패키지 ID·권한 — Play 업로드 전), S-09.
2. **다음 마이그레이션**: S-02(입력 검증+한도), S-04, S-05, S-08, S-07의 서버 날짜 계산, S-19. 함께 `rls.extra.test.ts`를 `app/test/`로 옮겨 CI에 연결(S-18).
3. **출시 전**: S-06(`delete-account`), S-03(클라우드 설정), S-11, S-01의 한도와 문서(T4) 갱신.
