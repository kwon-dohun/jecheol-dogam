# 데이터 모델 · 보안 규칙 · 내부 API — 제철도감

> 입력: docs/SPEC.md, docs/POLICY.md · 아키텍처: docs/ARCHITECTURE.md · 결정 이유: docs/adr/
> 스택은 Android(Kotlin) + Firebase(Auth, Firestore)다. DB가 Firestore(문서형)라서 템플릿의 "RLS"는 **Firestore 보안 규칙**으로, "API 명세"는 **서버 엔드포인트 없음 + 클라이언트 내부 모듈**로 쓴다.
> 작성일: 2026-11-10 · 상태: 초안

## 1. 데이터 구성

### 1-1. 앱 내장 데이터 (Firestore에 올리지 않음, ADR-0003)
`assets/foods.json` — 제철 음식 데이터. 앱 업데이트로만 바뀐다.

| 필드 | 타입 | 설명 |
|---|---|---|
| schemaVersion | int | 데이터 버전 (P-DATA-01) |
| foods[].id | string | 음식 ID (예: `jeoneo`). 문서·기록에서 foodId로 참조 |
| foods[].name | string | 표시 이름 |
| foods[].aliases | string[] | 영수증 품목 매칭용 별칭 (예: `전어구이`, `전어회`) |
| foods[].type | `seasonal` / `regional` | 제철 음식 / 지역 음식 |
| foods[].seasonByMonth | int[12] | 1~12월 상태. 0 시즌 아님 / 1 곧 시작 / 2 절정 / 3 막바지. 지역 음식은 전부 0 (연중) |
| foods[].dogamSeason | `spring` `summer` `autumn` `winter` `region` | 도감 탭 (P-DATA-01) |
| foods[].regions | string[] | 유명 지역 목록. `시도 시군구` 형식 (예: `충남 서천군`) |
| foods[].intro | string | 한 줄 소개 |

지역 키는 `시도 시군구`로 쓴다. "고성군"처럼 시군구 이름만으로는 중복되는 곳이 있기 때문이다 (강원 고성군, 경남 고성군).

### 1-2. Firestore (사용자 데이터)

```mermaid
erDiagram
  users ||--o{ records : "인증 기록"
  users ||--o{ dogam : "도감 칸"
  users ||--o{ badges : "뱃지"
  users ||--o{ receiptHashes : "영수증 해시 소유"
  users {
    string uid PK "Firebase Auth uid"
    string displayName "🔒 표시 이름"
    timestamp createdAt
    boolean ageConfirmed "만 14세 이상 확인"
    int xpYear "연 XP"
    int xpYearOf "XP가 속한 연도(기준 날짜의 연도)"
  }
  records {
    string recordId PK "자동 ID"
    string foodId "foods.json 참조"
    string route "mart nearby visit online"
    string method "receipt photo"
    string storeName "🔒 가게명(영수증)"
    string region "🔒 시도 시군구, 없으면 null"
    timestamp paidAt "영수증 결제일, 사진이면 null"
    int xpAwarded
    boolean firstForFood
    boolean firstForRoute
    string appMonth "기준 날짜의 월 예 2026-11"
    boolean simulated "날짜 시뮬레이션 중이었는지"
    timestamp createdAt
  }
  dogam {
    string foodId PK "문서 ID = foodId"
    string season "spring summer autumn winter region"
    timestamp filledAt
    map routes "route 별 최초 recordId와 시각"
  }
  badges {
    string badgeId PK "문서 ID = 뱃지 ID"
    timestamp earnedAt
    map meta "달별 마스터의 월, 지역 뱃지의 지역 등"
  }
  receiptHashes {
    string hash PK "SHA-256 hex, 문서 ID"
    string ownerUid FK
    timestamp createdAt
  }
```

체크:
- 모든 컬렉션에 생성 시각이 있다 (`createdAt` / `earnedAt` / `filledAt`).
- 삭제 정책: 계정 삭제는 즉시 삭제(P-DEL-01). 하위 컬렉션은 클라이언트가 순서대로 지운다 (Firestore는 하위 컬렉션을 자동으로 지우지 않는다).
- 🔒 컬럼은 개인정보처리방침의 수집 항목과 일치한다 (P-PRIV-01). 영수증 이미지, 원문 텍스트, 상세 주소, 합계 금액 원값은 어떤 컬렉션에도 없다.
- 티어는 저장하지 않고 `xpYear`에서 계산한다 (임계값 P-TIER-01).
- 인덱스: 복합 인덱스 필요 없음. 기록 목록은 `createdAt` 단일 필드 정렬, 영수증 해시는 `ownerUid` 단일 필드 조회로 충분하다.

### 1-3. 영수증 해시 만들기 (P-REC-01)
- 입력: `가게명 | 결제일시(분 단위) | 합계 금액`을 정규화한 문자열 (공백 제거, 숫자만 추출 등 규칙은 구현에서 고정).
- 출력: SHA-256 hex 64자 = `receiptHashes` 문서 ID.
- 합계 금액은 해시 입력으로만 쓰고 저장하지 않는다.

## 2. 권한 (Firestore 보안 규칙)
정책서 P-USR-01(회원/비회원), P-DEL-01(삭제), P-PRIV-01과 일치한다. 규칙은 **소유권, 필드 형식, 불변성, 증가 상한**만 검증한다 (ADR-0004).

| 컬렉션 | read | create | update | delete |
|---|---|---|---|---|
| users/{uid} | 본인 | 본인 (ageConfirmed가 true, xpYear 0) | 본인 (xpYear 증가분 ≤ 50, 연도 변경 시 0부터) | 본인 |
| users/{uid}/records | 본인 | 본인 | 불가 (추가만) | 본인 (계정 삭제용) |
| users/{uid}/dogam | 본인 | 본인 | 본인 (routes 갱신) | 본인 |
| users/{uid}/badges | 본인 | 본인 | 불가 | 본인 |
| receiptHashes/{hash} | 로그인한 누구나 문서 ID로 조회 (get). 목록(list)은 본인 것만 | 본인 (ownerUid가 본인) | 불가 | 소유자 |
| 그 외 모든 경로 | 불가 | 불가 | 불가 | 불가 |

비회원은 어떤 Firestore 문서도 읽지 못한다. 홈·음식 상세는 앱 내장 데이터라 로그인 없이 볼 수 있다 (Q1).

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() { return request.auth != null; }
    function isOwner(uid) { return signedIn() && request.auth.uid == uid; }

    match /users/{uid} {
      allow read, delete: if isOwner(uid);
      allow create: if isOwner(uid)
        && request.resource.data.keys().hasOnly(['displayName','createdAt','ageConfirmed','xpYear','xpYearOf'])
        && request.resource.data.ageConfirmed == true
        && request.resource.data.xpYear == 0;
      allow update: if isOwner(uid)
        && request.resource.data.keys().hasOnly(['displayName','createdAt','ageConfirmed','xpYear','xpYearOf'])
        && (
          (request.resource.data.xpYearOf == resource.data.xpYearOf
            && request.resource.data.xpYear >= resource.data.xpYear
            && request.resource.data.xpYear - resource.data.xpYear <= 50)
          ||
          (request.resource.data.xpYearOf > resource.data.xpYearOf
            && request.resource.data.xpYear >= 0
            && request.resource.data.xpYear <= 50)
        );

      match /records/{recordId} {
        allow read, create, delete: if isOwner(uid);
        allow update: if false;
      }
      match /dogam/{foodId} {
        allow read, create, update, delete: if isOwner(uid);
      }
      match /badges/{badgeId} {
        allow read, create, delete: if isOwner(uid);
        allow update: if false;
      }
    }

    match /receiptHashes/{hash} {
      allow get: if signedIn();
      allow list: if signedIn() && resource.data.ownerUid == request.auth.uid;
      allow create: if signedIn() && request.resource.data.ownerUid == request.auth.uid;
      allow update: if false;
      allow delete: if signedIn() && resource.data.ownerUid == request.auth.uid;
    }
  }
}
```

- 규칙에서 `get()` / `exists()`를 쓰지 않는다. 그래서 규칙 때문에 추가로 문서를 읽지 않고, "원자 연산당 문서 접근 20회" 한도에도 걸리지 않는다.
- `create`는 문서가 없을 때만 통과하므로, 같은 해시로 두 번째 `create`를 하면 거부된다. 이게 영수증 중복 검사다 (클라이언트는 먼저 `get`으로 확인해 친절한 메시지를 준다).
- 처음 프로젝트를 만들 때의 "테스트 모드"(전체 공개) 규칙은 쓰지 않는다. 위 규칙을 처음부터 배포한다.

## 3. API 명세

### 3-1. 서버 엔드포인트
**없음.** 서버 로직이 0개다 (ADR-0001). 금액·결제가 없고, XP는 본인 데이터에만 영향을 주는 값이라 서버 재검증이 필요한 지점이 없다. 광고주에게 방문 성과를 보여 주기 시작하는 시점(v2)에 서버 검증을 넣는다.

### 3-2. 클라이언트 내부 모듈 (구현 지도)
서버가 없으므로 도메인 규칙은 Firebase에 의존하지 않는 순수 Kotlin으로 둔다 (ADR-0001, 나중에 서버로 옮길 때 이 코드를 그대로 옮긴다).

| 모듈 | 책임 | Firebase 의존 | 기능 ID |
|---|---|---|---|
| `FoodCatalog` | foods.json 로드, 기준 날짜 월의 제철 목록, 상태 정렬, 별칭 매칭 | 없음 | F-HOME-01, F-DISH-01 |
| `Clock` (인터페이스) | 기준 날짜 제공 (실제 오늘 / 시연 날짜). 모든 날짜 계산은 이걸로 | 없음 | F-HOME-01 |
| `ReceiptOcr` | 이미지 → 텍스트 (ML Kit 한국어) | ML Kit | F-REC-01 |
| `ReceiptParser` | 텍스트 → 가게명·결제일시·합계·품목·주소(시도 시군구) | 없음 | F-REC-01 |
| `RecordPolicy` | 인증 가능 여부 판정: 방식×경로 허용표, 30일 유효기간, 방문 지역 확인 (P-REC-01) | 없음 | F-REC-02, F-REC-03 |
| `XpCalculator` | (음식, 경로) 첫 인증 여부와 방식으로 XP 계산 (P-XP-01, P-XP-02) | 없음 | F-REC-02, F-REC-03 |
| `TierCalculator` | 연 XP → 티어, 연도 변경 시 리셋 (P-TIER-01) | 없음 | F-TIER-01 |
| `BadgeEvaluator` | 새 뱃지 판정 (P-BADGE-01) | 없음 | F-DOGAM-02 |
| `RecordRepository` | 인증 확정 트랜잭션: 영수증 해시 확인, record·dogam·badges·users 쓰기 | Firestore | F-REC-02, F-REC-03, F-DOGAM-01, F-DOGAM-02, F-TIER-01 |
| `DogamRepository` | 도감·뱃지 조회 (캐시 포함) | Firestore | F-DOGAM-01, F-DOGAM-02 |
| `AuthRepository` | 구글 로그인, 로그아웃, 재인증, 계정 삭제 | Firebase Auth, Firestore | F-AUTH-01, F-AUTH-02 |

### 3-3. 결과·에러 형식
서버가 없어서 `{code, message}` 대신 도메인 결과 타입을 쓴다. 코드는 SPEC의 예외 표와 일치한다.

| code | 뜻 | 관련 기능 | 사용자 메시지 |
|---|---|---|---|
| `DUPLICATE_RECEIPT` | 같은 영수증이 이미 인정됨 | F-REC-02 | "이미 인증에 쓴 영수증이에요." |
| `DATE_EXPIRED` | 결제일이 30일 초과 또는 미래 | F-REC-02 | "30일 안에 결제한 영수증만 인증할 수 있어요." |
| `REGION_MISMATCH` | 방문 경로인데 주소가 지역 목록에 없음 | F-REC-02 | SPEC 참고 |
| `ROUTE_NOT_ALLOWED` | 그 방식으로는 못 고르는 경로 (사진+방문) | F-REC-03 | 사진 인증은 방문을 고를 수 없어요 |
| `OCR_UNREADABLE` | 필수 필드를 못 읽음 | F-REC-01 | "영수증을 읽지 못했어요…" |
| `NETWORK` | 확정 중 네트워크 실패 | F-REC-02, F-AUTH-02 | "인터넷에 연결되면 다시 눌러 주세요." |
| `UNAUTHENTICATED` | 로그인 만료 | 전반 | "로그인이 만료됐어요." |

## 4. 외부 연동

| 서비스 | 용도 | 문서 (Context7 ID) | 버전 (문서 기준, 구현 때 재확인) | 키·설정 보관 위치 |
|---|---|---|---|---|
| Firebase Auth + Credential Manager | 구글 로그인 | /websites/firebase_google | firebase-bom 35.1.0, androidx.credentials 1.3.0, googleid 1.1.1 | `google-services.json`(앱 설정, 서버 비밀 아님), `default_web_client_id` |
| Cloud Firestore | 사용자 데이터 | /websites/firebase_google | BoM에 포함 | 위와 같음. 규칙은 repo의 `firestore.rules`에 둔다 |
| ML Kit Text Recognition (한국어) | 영수증 OCR | developers.google.com/ml-kit | `text-recognition-korean` 16.0.1 (검색 결과 기준, 확인 필요) | 키 없음. **번들 모델**을 써서 모델 다운로드 지연을 피한다 |

- OAuth를 쓰려면 Firebase 콘솔에 **디버그와 릴리스 서명의 SHA-1을 모두** 등록해야 한다. 한쪽만 등록하면 시연 APK에서 로그인이 실패한다.
- 서버 전용 비밀(서비스 계정 키 등)은 쓰지 않는다. 키스토어 파일과 `local.properties`는 커밋하지 않는다.

## 5. 보안 위협 모델

| # | 위협 | 영향 | 대응 | 남는 위험 |
|---|---|---|---|---|
| T1 | 타인의 데이터 열람·수정 | 개인정보 노출 | 규칙의 소유권 검사, 기본 거부 | 없음 |
| T2 | XP·기록 값 조작 (클라이언트에서 직접 쓰기) | XP 신뢰 저하 | 증가 상한 50, records 추가만, 불변 | **막지 못함.** 본인 XP에만 영향 (순위표 없음). 광고 성과 증명 시점에 서버 검증 필요 (v2) |
| T3 | 같은 영수증 재사용 | XP 파밍 | 전역 해시 create-only | 탈퇴 후 재가입으로 재사용 가능 (ADR-0005) |
| T4 | 타인 영수증 해시 선점 (DoS) | 정상 인증 거부 | 해시가 영수증 내용(가게·분·금액)에서 나와 추측이 어려움 | 낮음, 수용 |
| T5 | 개인정보 유출 (영수증 이미지·텍스트) | 개인정보 노출 | 이미지 서버 미전송, 인증 후 삭제, 상세 주소·합계 미저장, **로그에 OCR 텍스트를 출력하지 않는 규칙** | 기기 분실은 범위 밖 |
| T6 | 구글 계정 탈취 | 계정 도용 | 구글 인증에 위임, 삭제 시 재인증 | 구글 계정 보안에 의존 |
| T7 | APK 변조로 시연 모드·날짜 검사 우회 | 부정 인증 | 없음 (공모전 범위) | 수용. 시연 모드는 설정에 노출하고 사용 설명서에 명시 |
| T8 | 키·서명 유출 | 계정 도용·위조 앱 | `google-services.json`은 비밀이 아님. API 키는 패키지명+SHA-1로 제한. 키스토어·`local.properties` 미커밋 | 키스토어 분실 시 같은 서명 재배포 불가 |
| T9 | 보안 규칙 오설정 (전체 공개) | 전체 데이터 노출 | 테스트 모드 금지, 규칙을 처음부터 배포, 배포 전 Rules Playground로 본인/타인/비회원 시나리오 확인 | 사람의 실수 |
| T10 | 무료 한도 소진으로 시연 중 중단 | 시연 실패 | 제철 데이터 앱 내장(읽기 최소), 규칙에서 추가 읽기 없음, 시연 전 팀 테스트는 에뮬레이터 | Spark는 한도 초과 시 해당 제품이 꺼짐. 시연 전 Blaze 전환과 한도 알림 검토 |
| T11 | 로그인 설정 오류 (SHA-1 불일치) | 로그인 불가 | 디버그·릴리스 SHA-1 모두 등록, 시연 APK로 사전 로그인 테스트 | – |
| T12 | 영수증 파싱 오류로 정상 인증 거부 | 사용 불편 | 필수 필드를 가게명·결제일시로 최소화, 실패 시 사진 인증으로 우회 | 인식률은 샘플로 측정 필요 |

## 6. 기능 ID ↔ 설계 매핑

| 기능 ID | 데이터 (1장) | 규칙 (2장) | 내부 모듈 (3-2) | 외부 연동 (4장) |
|---|---|---|---|---|
| F-AUTH-01 | users | users create | AuthRepository | Firebase Auth, Credential Manager |
| F-AUTH-02 | users, records, dogam, badges, receiptHashes | 각 delete | AuthRepository | Firebase Auth |
| F-HOME-01 | foods.json | 해당 없음 (내장 데이터) | FoodCatalog, Clock | 없음 |
| F-DISH-01 | foods.json, dogam | dogam read | FoodCatalog, DogamRepository | 없음 |
| F-REC-01 | 없음 (임시 이미지만, 저장 안 함) | 해당 없음 | ReceiptOcr, ReceiptParser | ML Kit |
| F-REC-02 | records, dogam, users, receiptHashes | records create, receiptHashes create, users update | RecordPolicy, XpCalculator, RecordRepository | Firestore |
| F-REC-03 | records, dogam, users | records create, users update | RecordPolicy, XpCalculator, RecordRepository | Firestore |
| F-DOGAM-01 | dogam, foods.json | dogam read | DogamRepository, FoodCatalog | Firestore |
| F-DOGAM-02 | badges, dogam, records | badges create | BadgeEvaluator, RecordRepository | Firestore |
| F-TIER-01 | users | users update | TierCalculator, XpCalculator | Firestore |
| F-MOCK-01 | 정적 화면 (데이터 없음) | 해당 없음 | 없음 | 없음 |
| F-MOCK-02 | 정적 화면 (데이터 없음) | 해당 없음 | 없음 | 없음 (지도 API 미사용, P-LOC-01) |
| F-MOCK-03 | 정적 화면 (데이터 없음) | 해당 없음 | 없음 | 없음 |
| F-MOCK-04 | 정적 화면 (데이터 없음) | 해당 없음 | 없음 | 없음 |
| F-NOTI-01 | v2 (FCM 토큰 저장 등은 그때 설계) | 해당 없음 | 없음 | FCM (v2) |

모든 MVP 기능 ID가 데이터·규칙·모듈 중 최소 한 곳에 매핑돼 있다. 목업과 v2 기능은 "해당 없음"으로 명시했다.
