---
title: AI 대화 응답을 Messages API 직접 호출로 당기기
slug: agent-chat-messages-api
stage: plan
status: draft
intent: .intent/intent_agent-chat-messages-api.md
spec: .intent/spec_agent-chat-messages-api.md
date: 2026-12-01
---

# AI 대화 응답을 Messages API 직접 호출로 당기기 — 구현 계획

## 바뀌는 파일

| 파일 | 무엇을 |
|---|---|
| `services/backend/src/platform/agent/runtime.ts` | 공용 이벤트 처리 · 프롬프트 함수, Messages API 경로, SDK 경로의 개인 키 분기 제거 |
| `services/backend/src/platform/agent/runtime.test.ts` | API 경로 테스트(글 · 도구 왕복 · 부품 뒤 멈춤 · 사용량 · 도구 누락), 개인 키 테스트 갱신 |
| `services/backend/src/api/main.ts` | 서버 키와 모델 ID를 런타임에 넘김 |
| `services/backend/test/load/agent-latency.test.ts` (새 파일) | 측정 스크립트. 기본 실행 · `test:load`에서 빠지고 `EXPRESSO_AGENT_BENCH=1`일 때만 돈다 |

## 작업 순서

1. 측정 스크립트 커밋 — `EXPRESSO_AGENT_BENCH` 없이 `vitest run`하면 건너뛴다.
2. `runtime.ts`에서 `promptFor` · `onStreamEvent` · `failUnfinished`를 뽑고 SDK 루프가 그것을 쓰게 한다 — 기존 `runtime.test.ts` 통과.
3. `#viaApi`와 생성자 인자 추가, 개인 키 분기 제거 — 새 테스트 통과.
4. `main.ts` 연결 — `typecheck` 통과.
5. 측정 스크립트에 `runtime` 갈래(새 런타임 그대로)를 더하고 `sdk` 갈래는 잡아 둔 옵션으로 직접 돌게 바꾼다 — 구독으로 짧게 한 번 돈다.
6. 구현 뒤 API 키 재측정은 하지 않는다(키를 다시 입력받지 않기로 함). 근거는 구현 전 측정의 Messages API 갈래(같은 루프 · 같은 입력)이고, 운영 배포 뒤 개인 키 대화로 동작을 확인한다.

## 가장 위험한 단계

3단계. 도구 왕복을 새로 짜면서 SDK가 해 주던 일(입력 검증 실패 처리, 부품 뒤 멈춤, 턴 상한)을 하나라도 빠뜨리면 운영 대화가 도구를 글로 흉내 내거나 멈추지 않는다. 테스트가 각 동작을 하나씩 잡는다. 운영에서 깨지면 이 PR을 되돌리면 지금 SDK 경로로 돌아간다(데이터 형식은 바뀌지 않는다).

## 검증

```
pnpm --filter "@expresso/backend^..." build
cd services/backend && npx tsc -p tsconfig.json --noEmit && npx vitest run src/platform/agent
pnpm test   # 루트, 패키지 하나씩
EXPRESSO_LOAD_TEST=1 EXPRESSO_AGENT_BENCH=1 AGENT_BENCH_ARMS=runtime,sdk,api npx vitest run test/load/agent-latency.test.ts
```

화면: 개인 키를 등록한 계정으로 AI 대화에서 「내 커리어 기록 목록 보여 줘」를 보내 작업 흔적(기록 목록 확인 → 완료)과 답이 지금처럼 뜨는지 본다(운영 배포 뒤).
