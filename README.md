# 제철도감

제철·지역 음식을 알려 주고, 영수증 인증이 계절별 도감·XP·티어로 쌓이는 Android 앱 (마스코트 "제철이"). IT 서비스 아이디어 공모전 출품용.

## 문서 (docs/)
읽는 순서:
1. [PRD.md](docs/PRD.md): 무엇을 왜 만드는지, MVP 3개
2. [SPEC.md](docs/SPEC.md): 기능 명세 (기능 ID `F-영역-번호`, 완료 조건)
3. [POLICY.md](docs/POLICY.md): 규칙 (XP, 인증, 개인정보 등)
4. [IA.md](docs/IA.md): 화면 목록, 메뉴 구조, 플로우
5. [DATA.md](docs/DATA.md): 데이터 구조, 보안 규칙, 내부 모듈
6. [ARCHITECTURE.md](docs/ARCHITECTURE.md): 구성도, 인증 확정 흐름
7. [adr/](docs/adr/): 결정 이유
8. [GLOSSARY.md](docs/GLOSSARY.md): 용어집 (같은 말을 같은 뜻으로 쓰기)

## 규칙
- 명세(SPEC)와 다르게 가야 하면 코드보다 명세를 먼저 고친다.
- 키스토어, `local.properties`는 커밋하지 않는다.
- 스택: Kotlin + Jetpack Compose, Firebase(구글 로그인, Firestore).
