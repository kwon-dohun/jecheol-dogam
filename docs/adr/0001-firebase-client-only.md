# ADR-0001 Firebase 클라이언트 전용, 서버 로직 0개

- **상태**: 확정 (2026-11-10)
- **관련**: docs/DATA.md, docs/ARCHITECTURE.md, ADR-0004

## 맥락
- 공모전 출품용 Android 앱이고, 사용자는 시연 규모(수십 명 이하)다. 팀은 3명이다.
- `STACK.md`는 Android 네이티브면 Firebase 쪽이 맞다고 한다.
- 결제·금액이 없고, XP는 본인 도감에만 영향을 준다 (순위표 없음).
- Cloud Functions는 Blaze(종량제, 카드 등록) 요금제가 필요하다.

## 결정
Firebase Auth(구글 로그인) + Firestore만 쓰고 서버 로직(Cloud Functions 등)은 만들지 않는다. 모든 계산은 클라이언트에서 한다. 단, **도메인 규칙은 Firebase를 모르는 순수 Kotlin 모듈**로 분리한다.

## 대안
| 대안 | 장점 | 버리는 이유 |
|---|---|---|
| Cloud Functions로 인증 확정을 서버에서 처리 | XP 위조를 막기 쉽다 | Blaze 필요, 공모전 범위에서 얻는 가치가 작다 |
| Supabase (Postgres + RPC) | SQL 제약과 서버 함수를 무료로 쓸 수 있다 | `STACK.md`와 어긋나고, 무료 프로젝트는 일정 기간 비활성이면 정지돼 시연 위험이 있다 |
| Cloudflare Workers + 별도 DB | 서버 로직 가능 | 계정·키·배포 지점이 늘어난다 |

## 결과
- 장점: 계정과 배포 지점이 적고 비용이 0에 가깝다.
- **XP는 신뢰 경계가 아니다.** 사용자가 자기 XP를 조작할 수 있다. 본인 도감에만 영향을 주므로 수용한다.
- **되돌리는 비용이 가장 큰 결정**이다 (Gemini 교차검증도 같은 지적). 광고주에게 "앱으로 실제 방문한 사람 수"를 증명해야 하는 시점(v2)에는 서버 검증이 필요하다. 그때 도메인 모듈(RecordPolicy, XpCalculator 등)을 서버로 옮기면 되도록 처음부터 Firebase 의존을 막아 둔다.
