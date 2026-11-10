# 아키텍처 — 제철도감

> 입력: docs/SPEC.md, docs/POLICY.md · 데이터와 규칙: docs/DATA.md · 결정 이유: docs/adr/
> 작성일: 2026-11-10 · 상태: 초안

## 1. 한 줄 요약
Android 앱 하나(Kotlin, Jetpack Compose, 단일 모듈)가 모든 로직을 들고, Firebase(Auth, Firestore)는 로그인과 사용자 데이터 저장만 맡는다. **서버 로직은 없다.**

## 2. 구성도
```mermaid
flowchart LR
  subgraph Device["Android 기기 (앱)"]
    UI["Compose UI (화면 S-01~S-12)"]
    VM["ViewModel"]
    Dom["도메인 (순수 Kotlin)\nFoodCatalog / RecordPolicy\nXpCalculator / TierCalculator\nBadgeEvaluator / ReceiptParser"]
    Repo["Repository\nRecord / Dogam / Auth"]
    OCR["ML Kit 한국어 OCR (기기 안)"]
    Assets["assets/foods.json (제철 데이터)"]
    Clock["Clock (기준 날짜, 시연 날짜)"]
    UI --> VM --> Dom
    VM --> Repo
    Dom --> Assets
    Dom --> Clock
    VM --> OCR
  end
  subgraph Firebase["Firebase (Google)"]
    Auth["Authentication (구글 로그인)"]
    FS[("Firestore\nusers / records / dogam / badges\nreceiptHashes")]
    Rules["보안 규칙"]
  end
  Repo --> Auth
  Repo --> FS
  FS --- Rules
```

원칙:
- **도메인 계층은 Firebase를 모른다.** 규칙(XP 계산, 인증 가능 여부, 티어, 뱃지)은 순수 Kotlin이라 단위 테스트가 쉽고, 나중에 서버로 옮길 때 그대로 옮긴다 (ADR-0001).
- **날짜는 `Clock`으로만 얻는다.** 시연용 날짜 시뮬레이션이 제철 상태, 달별 마스터, 티어 연도 계산에 일관되게 적용되게 한다.
- 영수증 이미지는 ML Kit가 읽은 뒤 바로 버리고 서버에 보내지 않는다 (ADR-0002).

## 3. 패키지 구조 (제안)
```
app/src/main/
  assets/foods.json
  java/.../jecheol/
    ui/            화면별 Composable (home, dish, record, dogam, settings, mock)
    viewmodel/     화면 상태 (UiState)
    domain/        FoodCatalog, RecordPolicy, XpCalculator, TierCalculator,
                   BadgeEvaluator, ReceiptParser, Clock   (Firebase 의존 금지)
    data/          RecordRepository, DogamRepository, AuthRepository, ReceiptOcr
    model/         Food, Record, DogamCell, Badge, Route, Method ...
```

## 4. 핵심 흐름: 인증 확정 (F-REC-02)
```mermaid
sequenceDiagram
  participant U as 사용자
  participant VM as ViewModel
  participant P as RecordPolicy / XpCalculator
  participant R as RecordRepository
  participant F as Firestore
  U->>VM: 확인 버튼 (음식·경로 선택 완료)
  VM->>P: 인증 가능한가? (방식×경로, 30일, 방문 지역)
  P-->>VM: 거절(코드) 또는 통과
  VM->>R: commit(record 후보)
  R->>F: get receiptHashes/{hash}
  alt 이미 존재
    R-->>VM: DUPLICATE_RECEIPT
  else 없음
    R->>F: 트랜잭션: dogam/{foodId} 읽기 → 첫 인증 판정
    R->>P: XP 계산 (조합 첫 인증 여부, 방식)
    R->>F: 쓰기: records, dogam, users.xpYear, badges, receiptHashes
    F-->>R: 커밋 (규칙 검증 통과)
    R-->>VM: Success(XP, 새 뱃지, 티어 변화)
  end
  VM-->>U: S-06 결과 화면
```
- 확정은 **네트워크가 필요하다** (트랜잭션은 오프라인에서 실패). 실패하면 입력을 유지하고 다시 시도하게 한다 (SPEC F-REC-02).
- 두 번째 `receiptHashes` 쓰기는 규칙의 `create`가 막는다. 동시에 같은 영수증을 올리는 경우에도 한쪽만 성공한다.

## 5. 오프라인과 캐시
- 홈·음식 상세·제철 달력은 앱 내장이라 오프라인에서도 동작한다.
- Firestore 읽기는 SDK의 오프라인 캐시를 쓴다. 도감·티어·뱃지는 마지막 상태를 보여 주고 "최신이 아닐 수 있어요"를 띄운다.
- 인증 확정, 계정 삭제는 온라인에서만 된다.

## 6. 테스트 전략
| 대상 | 방법 | 이유 |
|---|---|---|
| XpCalculator, TierCalculator, BadgeEvaluator, RecordPolicy, FoodCatalog | JUnit 단위 테스트 (SPEC의 완료 조건을 그대로 케이스로) | 순수 Kotlin이라 빠르고, 규칙이 핵심 로직이다 |
| ReceiptParser | 실제 영수증 샘플 10장 이상으로 인식 결과 확인 (PRD 지표) | 인식률이 가장 큰 불확실성 |
| 보안 규칙 | Firebase Rules Playground 또는 로컬 에뮬레이터에서 본인/타인/비회원 시나리오 | 규칙 오설정이 전체 노출로 이어진다 (T9) |
| 화면 흐름 | 에뮬레이터에서 직접 실행 (`/app-test`) | 시연 경로가 끝까지 도는지 확인 |

## 7. 빌드와 배포
- 마켓 출시는 하지 않는다. 릴리스 서명한 **APK**와 설치 설명서로 제출한다.
- 디버그와 릴리스 서명의 SHA-1을 모두 Firebase에 등록한다 (DATA.md 4장).
- 시연 모드(영수증 날짜 검사 생략)는 설정 화면의 토글로 켜고, 사용 설명서에 명시한다.

## 8. 의존성 (Context7 문서 기준, 구현 시 재확인)
| 라이브러리 | 버전 | 용도 |
|---|---|---|
| Firebase BoM | 35.1.0 | Auth, Firestore 버전 정렬 |
| androidx.credentials, credentials-play-services-auth | 1.3.0 | 구글 로그인 |
| googleid | 1.1.1 | 구글 ID 토큰 |
| ML Kit text-recognition-korean | 16.0.1 (검색 기준, 확인 필요) | 영수증 OCR (번들 모델) |
| Jetpack Compose | 구현 시 최신 안정 BoM | UI |

## 9. 미결정·확인할 것
- ML Kit 한국어 최신 버전과 번들 모델의 앱 크기 영향.
- Spark 무료 구간에서 시연 규모가 안전한지 (T10). 시연 전 Blaze 전환 여부.
- 영수증 해시의 정규화 규칙 (구현 시 샘플 영수증으로 고정).
