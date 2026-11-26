# 테스트 계획 — 제철도감

> 원칙은 ARCHITECTURE.md 6장. 이 문서는 무엇을 어떤 명령으로 확인하는지만 적는다.

| 대상 | 명령 / 방법 | 언제 |
|---|---|---|
| 도메인 규칙 (`app/src/domain/`) | `cd app && npm test` (node:test, 의존성 없음) | 커밋마다 (pre-commit, CI) |
| 타입·린트 | `npm run typecheck`, `npm run lint` | 커밋마다 (pre-commit, CI) |
| RLS·`commit_record` | `supabase/rls.test.ts` (사용자 2명: 본인/타인/비회원) | 마이그레이션을 바꿀 때 |
| OCR 인식률 | dev build의 `/dev/ocr` 화면, 영수증 20장 (합격선 14장) | 출시 전 1회 이상 (ADR-0006) |
| 화면 흐름 | Android 에뮬레이터 또는 실기기에서 SPEC 완료 조건대로 | 기능 완료 때 |

각 기능의 완료 조건(AC)은 SPEC.md에 있다. 테스트 이름에 기능 ID를 붙인다 (예: `F-REC-02 AC-2`).
