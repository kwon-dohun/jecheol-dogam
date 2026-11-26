# 아키텍처 — 제철도감

> 입력: docs/SPEC.md, docs/POLICY.md · 데이터와 규칙: docs/DATA.md · 결정 이유: docs/adr/ (특히 ADR-0006)
> 작성일: 2026-11-10 · 개정 2026-11-11 (XP·티어 → 씰·도장·앨범) · **개정 2026-11-27 (공모전 Android/Firebase → 실서비스 Expo/Supabase)** · 상태: 초안
> 라이브러리 이름은 **후보**다. 버전은 구현 직전에 Context7·공식 문서로 확인한다 (아래 8장).

## 1. 한 줄 요약
Expo(React Native, TypeScript) 앱 하나가 화면과 도메인 규칙을 들고, Supabase(Auth, Postgres+RLS)는 로그인과 사용자 데이터 저장을 맡는다. 서버 로직은 **인증 확정 RPC 1개와 계정 삭제 함수 1개**뿐이다. 웹은 출시 알림을 받는 얇은 랜딩(Next.js, Vercel)이다.

## 2. 구성도
```mermaid
flowchart LR
  subgraph Device["기기 (iOS / Android 앱)"]
    UI["Expo Router 화면 (S-00~S-14)"]
    Hook["화면 상태 (hooks)"]
    Dom["도메인 (순수 TypeScript)\nfoodCatalog / recordPolicy\nsealCalculator / badgeEvaluator\nhomeMessage / receiptParser"]
    Repo["data 계층\nrecordRepo / albumRepo / authRepo"]
    OCR["ML Kit 한국어 OCR (기기 안, dev build)"]
    Assets["data/foods.json (제철 데이터, EAS Update로 갱신)"]
    Clock["clock (기준 날짜, 개발 빌드 전용 날짜 조정)"]
    UI --> Hook --> Dom
    Hook --> Repo
    Dom --> Assets
    Dom --> Clock
    Hook --> OCR
  end
  subgraph Supa["Supabase (서울)"]
    Auth["Auth (카카오·구글·Apple)"]
    PG[("Postgres\nprofiles / records / album_cells\nbadges / receipt_hashes")]
    RPC["rpc commit_record (한 트랜잭션)"]
    Fn["Edge Function delete-account"]
    RLS["RLS (모든 표)"]
  end
  Repo --> Auth
  Repo --> PG
  Repo --> RPC
  Repo --> Fn
  PG --- RLS
  Web["웹 랜딩 (Next.js, Vercel)\n출시 알림 이메일 수집"] --> PG
```

원칙:
- **도메인 계층은 Supabase를 모른다.** 규칙(인증 가능 여부, 씰 단계·도장, 뱃지)은 순수 TS라 vitest로 빠르게 테스트하고, 순위표·성과 증명이 생기면 RPC 안으로 옮긴다 (ADR-0006).
- **날짜는 `clock`으로만 얻는다.** 제철 상태, 홀로그램(절정) 판정, 앨범 연도, 연속 주 계산이 한 기준 날짜를 쓴다. 날짜 조정(시연 모드)은 **개발 빌드에서만** 켠다. 릴리스에는 노출하지 않는다 (부정 인증 방지).
- 영수증 이미지는 OCR이 읽은 뒤 바로 버리고 서버에 보내지 않는다. 인증 사진도 서버에 올리지 않고 기기에만 둔다 (ADR-0002, ADR-0006).

## 3. 폴더 구조 (제안, 한 repo의 `app/`과 `landing/`)
```
app/
  app/                 Expo Router 화면 (onboarding, home, dish, record, album, settings, mock)
  src/
    domain/            foodCatalog, recordPolicy, sealCalculator, badgeEvaluator,
                       homeMessage, receiptParser, clock   (Supabase import 금지)
    data/              recordRepo, albumRepo, authRepo, receiptOcr, supabase 클라이언트
    model/             Food, Record, AlbumCell, Badge, Route, Method ...
  data/foods.json, solarterms.json, weekly.json
supabase/
  migrations/          표, RLS, commit_record 함수
  functions/delete-account/
  rls.test.ts          본인/타인/비회원 시나리오 (STACK.md 패턴)
landing/               Next.js 랜딩 (출시 알림 폼)
```
레시피(`recipes.json`)는 이번 범위에서 뺀다 (ADR-0006).

## 4. 핵심 흐름: 인증 확정 (F-REC-02)
```mermaid
sequenceDiagram
  participant U as 사용자
  participant H as 화면 상태
  participant P as recordPolicy / sealCalculator
  participant R as recordRepo
  participant S as Supabase (rpc commit_record)
  U->>H: 확인 버튼 (음식·경로 선택 완료)
  H->>R: 이번 해 칸 상태 읽기 (album_cells)
  H->>P: 인증 가능한가? (방식×경로, 날짜, 방문 지역)
  P-->>H: 거절(코드) 또는 통과
  H->>P: 새로 받는 것 계산 (일반·홀로그램·도장·금테)
  H->>R: commit(record 후보, gained, receiptHash)
  R->>S: rpc commit_record (한 트랜잭션)
  alt receipt_hashes 기본키 충돌
    S-->>R: DUPLICATE_RECEIPT
  else 성공
    S->>S: receipt_hashes, records insert → album_cells upsert (단계는 OR로만 켜짐) → profiles 연속 주 → badges upsert
    S-->>R: 결과
    R-->>H: Success(씰 단계, 새 도장, 새 뱃지)
  end
  H-->>U: S-06 결과 화면
```
- 확정은 **네트워크가 필요하다.** 실패하면 입력을 유지하고 다시 시도하게 한다 (SPEC F-REC-02).
- 중복은 DB의 `receipt_hashes.hash` 기본키가 막는다. 동시에 같은 영수증을 올려도 한쪽만 성공한다.
- 칸 상태를 읽고 계산하는 사이에 같은 사용자가 다른 기기에서 인증하면 계산이 낡을 수 있다. RPC가 단계를 **켜기만(OR)** 하므로 값이 줄어들지는 않고, 어긋난 도장은 다음 인증 때 맞춰진다 (수용).

## 5. 오프라인과 캐시
- 홈·음식 상세·제철 달력은 앱 내장 데이터라 오프라인에서도 동작한다.
- 앨범·뱃지는 마지막으로 받은 값을 로컬에 캐시해 보여 주고 "최신이 아닐 수 있어요"를 띄운다 (캐시 방식은 구현 때 정한다).
- 인증 확정, 계정 삭제는 온라인에서만 된다.

## 6. 테스트 전략
| 대상 | 방법 | 이유 |
|---|---|---|
| sealCalculator, badgeEvaluator, recordPolicy, foodCatalog, homeMessage | vitest 단위 테스트 (SPEC의 완료 조건을 케이스로) | 순수 함수라 빠르고, 규칙이 핵심 로직이다 |
| receiptParser + OCR | 실제 영수증 20장으로 인식 결과 측정 (합격선: 가게명·결제일 모두 맞힌 것 14장 이상, ADR-0006) | 인식률이 가장 큰 불확실성. **가장 먼저 만드는 PoC** |
| RLS | `supabase/rls.test.ts`: 사용자 2명으로 본인/타인/비회원 시나리오 (`dressup-closet` 패턴) | 오설정이 전체 노출로 이어진다 (T9) |
| commit_record | 로컬 Supabase에서 중복 영수증, 단계 되돌림 시도, 타인 id 시도 | 한 트랜잭션 보장 확인 |
| 화면 흐름 | Android 공기계 실기기로 직접 실행 (`/app-test`는 Kotlin 에뮬레이터용이라 그대로는 못 씀). iOS는 TestFlight 테스터 | 카메라·OCR은 시뮬레이터로 확인할 수 없다 |

## 7. 빌드와 배포
- EAS Build로 Android(AAB) 먼저 낸다. iOS는 인스타 4주 게이트 통과 뒤 (ADR-0006).
- Play 신규 개인 계정의 비공개 테스트 요건, Apple 심사의 Sign in with Apple·계정 삭제 요건은 **출시 전 현재 규정을 확인한다.**
- 제철 데이터·문구 수정은 EAS Update로 배포한다 (네이티브 코드 변경이 없을 때).
- 시크릿: `service_role` 키는 Edge Function에서만 쓰고 앱에 넣지 않는다. 키스토어·`.env`는 커밋하지 않는다.

## 8. 의존성 (후보, 구현 직전 Context7로 확인)
| 라이브러리 | 용도 | 상태 |
|---|---|---|
| expo, expo-router, expo-dev-client | 앱 골격, dev build | 최신 안정 SDK 확인 |
| @supabase/supabase-js | Auth, DB, RPC | 확인 |
| 소셜 로그인 (카카오·구글·Apple) | Supabase OAuth + 네이티브/시스템 브라우저 | **방식 미정** (9장) |
| Expo용 ML Kit 한국어 텍스트 인식 패키지 | 영수증 OCR | **유지 상태 미확인. PoC 첫 작업** |
| expo-camera / expo-image-picker | 촬영·선택 | 확인 |
| expo-notifications | 알림(v2) | v2 |
| vitest | 도메인 테스트 | 확인 |

## 9. 미결정·확인할 것
- Expo용 ML Kit 한국어 OCR 패키지 선택과 앱 크기 영향 (PoC).
- 소셜 로그인 3종을 Expo에서 붙이는 구체 방식(네이티브 SDK vs Supabase OAuth + 시스템 브라우저)과 카카오 동작.
- 영수증 해시의 정규화 규칙 (샘플 영수증으로 고정).
- 앨범 캐시 방식(로컬 저장소 선택).
- 웹 랜딩의 도메인·이메일(Resend) 설정 (`STACK.md` 출시 전 필수 항목).
