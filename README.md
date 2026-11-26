# 제철도감

제철·지역 음식을 알려 주고, 영수증 인증이 해마다 새로 쓰는 씰 앨범에 쌓이는 모바일 앱(iOS·Android, 마스코트 "제철이"). 공모전 출품작에서 출발해 인스타그램 계정으로 유입을 만드는 실서비스로 전환 중이다 (결정: [ADR-0006](docs/adr/0006-expo-supabase-real-service.md)).

## 문서 지도 (docs/)
| 파일 | 내용 | 언제 갱신 |
|---|---|---|
| [PRD.md](docs/PRD.md) | 무엇을 왜, MVP, 지표·게이트 | 방향이 바뀔 때 |
| [SPEC.md](docs/SPEC.md) | 기능 명세 (기능 ID `F-영역-번호`, 완료 조건) | 코드보다 먼저 |
| [POLICY.md](docs/POLICY.md) | 규칙 (씰·인증·개인정보) | 규칙이 바뀔 때 |
| [IA.md](docs/IA.md) | 화면 목록, 메뉴, 플로우 | 화면이 바뀔 때 |
| [DATA.md](docs/DATA.md) | 표, RLS, RPC, 내부 모듈 | 마이그레이션 전에 |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | 구성도, 인증 확정 흐름 | 구조가 바뀔 때 |
| [TEST.md](docs/TEST.md) | 무엇을 어떤 명령으로 확인하나 | 테스트 방식이 바뀔 때 |
| [TRACKING.md](docs/TRACKING.md) | 지표·이벤트 | 출시 전 `/launch-ready` |
| [GLOSSARY.md](docs/GLOSSARY.md) | 용어집 | 새 용어가 생길 때 |
| [adr/](docs/adr/) | 결정 이유 | 되돌리기 어려운 결정마다 |
| [legal/](docs/legal/) | 처리방침·약관 초안 | 출시 전 |
| [HANDOFF.md](docs/HANDOFF.md) | 지금 어디까지 왔나 | 세션이 끝날 때 |

## 규칙
- 명세(SPEC)와 다르게 가야 하면 코드보다 명세를 먼저 고친다.
- 키스토어, `.env`, `service_role` 키, Expo 토큰은 커밋하지 않는다.
- 스택: Expo(TypeScript) + Supabase(Auth, Postgres+RLS). 웹은 출시 알림 랜딩(Next.js, Vercel). 공통 스택 표준은 상위 폴더 `STACK.md`의 "모바일 앱" 절.
- 기존 Kotlin·Firebase 기록은 git 기록과 폐기된 ADR-0001에 남아 있다.
