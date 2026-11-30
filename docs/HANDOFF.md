# 핸드오프 — 제철도감

> 세션이 끝날 때 갱신한다. 다음 세션은 여기서 시작한다.

## 2026-11-27
- **상태**: 공모전 → 실서비스 전환 결정 (ADR-0006). 문서 사슬을 Expo+Supabase 기준으로 개정. `app/`에 Expo 58 + Expo Router 골격, OCR PoC 화면(`/dev/ocr`), 린트·포맷·테스트·pre-commit·CI.
- **OCR**: 엔진 `rn-mlkit-ocr`. 첫 EAS 빌드는 라틴 모델 누락으로 Kotlin 컴파일 실패 → `ocrModels`에 `latin` 추가함. 재빌드 성공(EAS 빌드 c2ab579f, OCR PoC는 이 APK로 측정 가능). 단 그 뒤 `expo-sqlite`를 넣어서 앱 본편은 다시 빌드해야 한다. 측정(20장, 합격선 14장)은 미뤘다.
- **커밋 안 된 작업 (같은 날 후반)**: SPEC 본문 개정(F-AUTH-01·02, F-REC-03, F-ONB-02, F-LAND-01), `tools/build_foods.py` → `app/data/foods.json`(33종)·`app/assets/foods/`(384px)·`app/src/data/foodImages.ts`, 도메인 `food.ts`·`seal.ts`·`recordPolicy.ts`·`streak.ts`와 테스트, 첫 마이그레이션 `supabase/migrations/20261127000000_init.sql`(표 6개·RLS·`commit_record`), RLS 통합 테스트 `app/test/rls.test.ts`(`npm run test:db`, **아직 한 번도 안 돌림**), `expo-sqlite`·`react-native-url-polyfill`·`@supabase/supabase-js` 설치.
- **다음**: ① 로컬 Supabase 시작 — **2026-11-27 시도는 "Docker Desktop is unable to start"로 실패.** Docker Desktop을 직접 켜서 엔진이 Running인지 확인한 뒤 `npx supabase start`. 계속 안 되면 클라우드(서울) 개발 프로젝트로 전환 검토 → `npm run test:db` 통과시키기 ② `src/data/supabase.ts`(공식 Expo 예제: expo-sqlite localStorage) ③ 화면: 홈 그리드 → 음식 상세 → 사진 인증 → 앨범. 로그인은 개발 빌드 전용 이메일 테스트 로그인으로 먼저, 소셜 3종은 각 개발자 콘솔 등록 후(도훈 작업) ④ 네이티브 패키지가 늘었으니 dev build 다시 → 에뮬레이터(로컬 DB 주소는 `10.0.2.2:54321`).
- **미확인**: 소셜 로그인 3종의 Expo 연결 방식, Apple 토큰 철회, 같은 이메일 계정 연결.

## 2026-11-27 (이어서)
- **끝남·커밋됨**: Supabase 클라이언트(`app/src/data/supabase.ts`, 공식 Expo 예제 방식), 화면 5개 — 홈 그리드(`/`), 음식 상세(`/dish/[id]`), 사진 인증(`/record`), 앨범+환영 씰(`/album`), 로그인(`/login`, 소셜 3종은 "준비 중", 개발 빌드 전용 이메일 테스트 로그인). 기능 위주 최소 UI이고 디자인 시안(v10) 적용은 아직.
- **막힘**: Docker Desktop이 안 뜬다(WSL 응답 없음). 도훈이 직접 고치기로 함. 고친 뒤: 저장소 루트에서 `npx supabase start`(CLI v2.122.0 고정, 포트 55xxx — 옷장 앱이 54xxx 사용) → `app/.env.local`에 `EXPO_PUBLIC_SUPABASE_URL=http://10.0.2.2:55321`(에뮬레이터 기준)과 anon 키 → `cd app && npm run test:db`.
- **dev build 완료**: expo-sqlite 등을 넣은 빌드 cb9a2c7b (EAS). 에뮬레이터·공기계에 이 APK를 설치하고 `npx expo start`로 붙는다.
- **다음**: RLS 테스트 통과 → 에뮬레이터에서 가입 → 사진 인증 → 앨범 흐름 확인 → 디자인 시안 적용(impeccable) → 뱃지(F-DOGAM-02)·찜·숨기기.

## 2026-11-27 (에뮬레이터 확인)
- **확인됨 (Pixel 9 Pro 에뮬레이터, Android 17, 로컬 Supabase)**: 가입 → 홈(11월: 사과 절정, 갈치·감·꽃게·대하·밤 막바지 D-3) → 사과 상세(달력·"7월~11월 제철 · 10~11월이 제일 맛있어요") → 사진 인증(마트) → "사과 씰을 받았어요!" → 앨범(환영 씰, 사과 1/3). DB에도 칸·기록·연속 주가 맞게 저장됨. RLS 통합 테스트 10개 통과.
- **고친 버그**: Expo Router `Link asChild` 아래에 배열 스타일을 넘기면 오류 → `StyleSheet.flatten`.
- **에뮬레이터 요령**: ① GPU 모드면 화면이 검게 나올 수 있다 → `emulator -avd Pixel_9_Pro -gpu swiftshader_indirect`. ② Android 17은 dev client가 PC의 Metro에 붙을 때 `ACCESS_LOCAL_NETWORK` 권한이 필요한데 권한 창이 응답 없음이 될 수 있다 → `adb shell pm grant dev.jecheol.dogam android.permission.ACCESS_LOCAL_NETWORK`. 릴리스 앱은 인터넷의 Supabase에 붙으므로 해당 없음(확인 필요). ③ `adb reverse tcp:8081 tcp:8081` 후 `exp+jecheol-ocr-poc://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081`로 연다.
- **다음**: 디자인 시안 v10 적용(impeccable) → 뱃지(F-DOGAM-02)·찜(F-FAV-01)·숨기기(F-PREF-01)·첫 실행 안내(F-ONB-01) → 영수증 인증(OCR 측정 포함).

## 2026-11-28 디자인 시안 적용
- **끝남**: 홈·상세·인증(촬영→음식·경로→결과)·앨범·로그인에 v10 시안 적용. 하단 탭바(홈·인증·씰 앨범), 제철이 한마디(첫 사용자/막바지 D-day/절정, 테스트 포함). 에뮬레이터에서 가입→가운데 인증→감 사진 인증→결과→앨범까지 화면 확인.
- **구현 차이**: DESIGN.md 9장 (본문 시스템 글꼴, Feather 아이콘, 홀로그램 이미지).
- **주의**: PC를 다시 켜면 Docker가 내려가 있다 → Docker Desktop 실행 후 `npx supabase start`. 첫 번들 로딩은 10초 넘게 빈 화면일 수 있다(글꼴·그림 로딩).
- **다음**: 뱃지(F-DOGAM-02)·찜(F-FAV-01)·숨기기(F-PREF-01)·첫 실행 안내(F-ONB-01) → 영수증 인증(OCR 측정 포함).

## 2026-11-30 외부 LLM 결과물 반영
- **영수증 파서**: 가상 OCR 60건(`app/src/domain/fixtures/receipts.json`, 외부 LLM 생성)으로 측정해 27% → 98%(가게명·결제일 모두 맞음). 숫자 속 O·l 보정, 날짜 4형식·오전/오후, 자모 합치기, 머리말·주소·상품 줄 제외. 90% 회귀 테스트 추가. 측정: `cd app && node ../tools/measure_parser.ts -v`. **실제 영수증 측정(합격선 20장 중 14장)은 아직이다** — 가상 데이터에 맞춘 결과라 실제 ML Kit 출력과 다를 수 있다.
- **음식 콘텐츠**: 30종 소개·고르는 법·보관·안전 문구(`design/food-content.json`). 근거 미확인 초안, 3곳 고침. 상세 화면 "어디서 사나"에 고르는 법·보관, 소개 아래 안전 문구 표시. 화면은 에뮬레이터로 아직 안 봤다.
- **법률 초안**: `docs/legal/privacy-and-terms-draft.md`. 5곳 고침(맨 위 주석). 남은 [확인 필요] 80곳은 운영자 정보·법률 판단. 게시 전 개인정보 포털 작성 도구 대조 + 법률 검토.


## 2026-11-30 외부 LLM 리뷰 반영
- **고침**: 마이그레이션 `20261130000000_harden` — 입력 검증·하루 50건 한도, profiles INSERT 컬럼 제한, `join_waitlist` 함수, 앨범 연도·월·연속 주를 서버가 한국 시각으로 계산(`commit_record` 인자 4개 삭제). RLS 테스트 10 → 18개 통과. 앱: 오프라인 인증 버튼 잠김, 빈 catch, `/dev/*` 릴리스 차단, RECORD_AUDIO 차단·권한 문구·allowBackup 끔.
- **주의**: `app.json` 권한이 바뀌어서 다음 dev build부터 반영된다. 지금 APK(cb9a2c7b)로도 JS 변경은 돈다.
- **결정됨**: 앱 이름 "제철도감", 패키지·번들 ID `dev.jecheol.dogam` (Play에 올리면 못 바꿈). slug `jecheol-ocr-poc`는 EAS 프로젝트와 묶여 있어 그대로 둔다(사용자에게 안 보임, dev client 스킴 `exp+jecheol-ocr-poc`). **패키지가 바뀌어서 dev build를 새로 해야 한다** (옛 APK는 `dev.jecheol.ocrpoc`로 따로 깔려 있음).
- **다음**: 계정 삭제(F-AUTH-02, 출시 차단) → 뱃지·찜·숨기기 → 영수증 인증. 처리 상태표: `docs/review/2026-11-30/README.md`.
