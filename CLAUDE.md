# 제철도감 — 에이전트 규칙

제철·지역 음식을 영수증 인증으로 씰 앨범에 모으는 모바일 앱. 스택과 결정 이유는 `docs/adr/0006-expo-supabase-real-service.md`. 이어서 일할 땐 `docs/HANDOFF.md`부터 읽는다.

## 구조
- `app/` Expo 58 (Expo Router, `src/app/`가 화면). Expo는 SDK마다 바뀌니 `app/AGENTS.md`를 따른다 (기억 말고 버전 문서).
- `app/src/domain/` 순수 TypeScript 도메인 규칙. **Supabase·React Native import 금지.**
- `supabase/` 마이그레이션·RLS·함수. 표·권한의 원본 설계는 `docs/DATA.md`.
- Python은 `py`로 실행한다 (이 PC의 `python`은 빈 껍데기).

## 문서 사슬 규칙
- **명세(SPEC) 없이 코드 금지.** 명세와 다르게 가야 하면 `docs/SPEC.md`부터 고친다.
- 커밋 메시지에 기능 ID: `feat(F-REC-02): …`. 테스트 이름에도 기능 ID와 AC 번호.
- 개인 repo라 브랜치·PR 없이 main에 직접 커밋한다.

## 품질 기준
- 통과 기준: `cd app && npm run lint && npm run typecheck && npm test` 0 에러. pre-commit과 CI가 같은 걸 돌린다.
- **금지 우회**: 테스트 `skip`·`only`·삭제, 단언 약화, `eslint-disable`·`@ts-ignore`·`@ts-expect-error`·`any` 추가, CI 단계 끄기, `--no-verify` 커밋, 에러를 `catch`로 삼키기. 진짜 예외가 필요하면 코드에 이유 주석 + 도훈 승인 후에만.

## 개인정보·보안
- 영수증·인증 사진은 서버로 보내지 않는다. OCR 원문을 로그에 찍지 않는다 (ADR-0002).
- 모든 표에 RLS. 쓰기는 `commit_record` RPC만 (DATA.md 2장).
- `service_role` 키, `.env*`(예시 제외), 키스토어, Expo 토큰은 커밋하지 않는다.
- 개발 빌드 전용 기능(시연 날짜, OCR 직접 입력, `/dev/*` 화면)은 `__DEV__`로 막고 릴리스에 넣지 않는다.
