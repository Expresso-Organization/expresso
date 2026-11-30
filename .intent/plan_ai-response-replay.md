---
title: 같은 입력의 AI 응답 재생
slug: ai-response-replay
stage: plan
status: draft
intent: .intent/intent_ai-response-replay.md
spec: .intent/spec_ai-response-replay.md
date: 2026-11-30
---

# 같은 입력의 AI 응답 재생 — 구현 계획

## 바뀌는 파일

| 파일 | 무엇을 |
|---|---|
| `services/backend/src/config/runtime-config.ts` | `AI_REPLAY_MODE` · `AI_REPLAY_USER_EMAILS` 추가 |
| `services/backend/src/platform/ai/replay.ts` | `ReplayGate` · `ReplayStore` · `ReplayingAiClient` |
| `services/backend/src/platform/ai/replay.test.ts` | 구조화 호출 저장 · 재생 · 계정 한정 · 스키마 어긋남 테스트 |
| `services/backend/src/platform/ai/replay.integration.test.ts` | Redis 저장소 읽기 · 쓰기 · 만료 · 지우기(`TEST_REDIS_URL`이 있을 때) |
| `services/backend/src/platform/ai/create-client.ts` | 재생 클라이언트를 `MeteredAiClient` 바깥에 씌우는 선택 인자 |
| `services/backend/src/platform/agent/replay.ts` | 대화 키 · 테이프 · id 대응표 · 조각 내보내기 |
| `services/backend/src/platform/agent/replay.test.ts` | 키 · id 대응 · 조각 테스트 |
| `services/backend/src/platform/agent/runtime.ts` | 처리기 모으기 · 녹화 · 재생 분기 |
| `services/backend/src/platform/agent/runtime.test.ts` | 녹화한 실행을 모델 없이 다시 진행하는 통합 테스트 |
| `services/backend/src/config/runtime-config.test.ts` | 기본값 `off`와 이메일 목록 읽기 |
| `services/backend/src/api/main.ts` · `worker/main.ts` | 저장소와 문을 만들어 넘김 |
| `docs/operations/AI_RESPONSE_REPLAY.md` | 켜는 법 · 녹화 순서 · 지우는 법 |

구현 중 이 표에서 벗어나면 같은 커밋에서 이 파일을 고친다.

## 작업 순서

1. 설정 두 변수 — `loadRuntimeConfig` 테스트가 기본값 `off`를 본다.
2. `platform/ai/replay.ts`와 테스트 — 메모리 저장소로 저장 · 재생 · 한정을 확인한다.
3. `create-client.ts` · `api/main.ts` · `worker/main.ts` 연결 — 타입 검사.
4. `platform/agent/replay.ts`와 테스트 — 키 · id 대응 · 조각.
5. `runtime.ts` 녹화 · 재생 분기 — 기존 `runtime.test.ts` 유지.
6. 운영 문서. `.env.example`은 홈 레포 지침상 열지 않아 두 변수의 설명을 운영 문서에 둔다.
7. 타입 검사 · 테스트 · 로컬 `record` → `replay` 확인.

```mermaid
flowchart TD
  S1["1단계: 설정<br/>runtime-config.ts"] --> S2["2단계: 구조화 호출 재생<br/>platform/ai/replay.ts"]
  S2 --> S3["3단계: 조립<br/>create-client.ts · main.ts"]
  S3 --> S4["4단계: 대화 테이프와 id 대응<br/>platform/agent/replay.ts"]
  S4 --> S5["5단계: 녹화 · 재생 분기<br/>platform/agent/runtime.ts"]:::risk
  S5 --> S6["6단계: 운영 문서<br/>docs/operations"]
  S6 --> S7["검증: typecheck · test · 로컬 record → replay"]
  classDef risk fill:#FCEBEB,stroke:#A32D2D,color:#501313
```

## 가장 위험한 단계

5단계. `runtime.ts`는 모든 사용자의 대화가 지나는 자리다. 재생 인자가 없으면 추가한 코드가 처리기를 이름으로 모으는 일만 하도록 두고, 녹화 · 재생은 문(`ReplayGate`)을 지난 계정에서만 돈다. 문제가 나면 운영에서 `AI_REPLAY_MODE`를 지우고 다시 띄우면 이전 동작이다. 코드를 되돌릴 때는 머지 커밋 하나를 revert한다.

## 검증

```
pnpm --filter @expresso/backend typecheck
pnpm --filter @expresso/backend test
```

로컬: `AI_REPLAY_MODE=record`로 대화 한 턴을 보낸 뒤 `replay`로 바꿔 새 대화에서 같은 말을 보낸다. 두 번째 실행에서 `ai_usage`에 `agent_chat` 줄이 늘지 않는다.
