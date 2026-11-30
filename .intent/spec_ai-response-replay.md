---
title: 같은 입력의 AI 응답 재생
slug: ai-response-replay
stage: spec
status: draft
intent: .intent/intent_ai-response-replay.md
date: 2026-11-30
---

# 같은 입력의 AI 응답 재생 — 명세

## 요구사항

- [ ] `AI_REPLAY_MODE`(`off` 기본 · `record` · `replay`)와 `AI_REPLAY_USER_EMAILS`(쉼표로 나눈 이메일)가 없거나 `off`면 API · Worker의 동작이 지금과 같다.
- [ ] 구조화 호출: `options.userId`가 목록의 계정이고 `callKey`가 같으면 `replay`에서 안쪽 클라이언트를 부르지 않고 저장한 `data`를 스키마로 다시 검증해 돌려준다. `onPartial`이 있으면 조각을 시간 간격을 두고 흘린다.
- [ ] 구조화 호출 재생은 사용량 장부(`MeteredAiClient`)에 적히지 않는다.
- [ ] 에이전트 대화: 키는 사용자 id · 서버 인증 여부 · 지금까지의 사용자 메시지 글 순서 · 서버 계기(event)로 만든다. `replay`에서 저장본이 있으면 SDK `query`를 부르지 않는다.
- [ ] 에이전트 재생은 저장한 글을 조각내 `emit`하고, 도구 호출은 저장한 입력으로 등록된 처리기를 그대로 부른다.
- [ ] 녹화 때의 프롬프트 · 도구 응답과 지금 것을 같은 자리끼리 견주어 달라진 id(UUID · 24자리 16진수)를 새 id로 바꿔 도구 입력과 글에 적용한다.
- [ ] 재생 중 처리기가 녹화 때 성공한 호출에서 거절 · 실패하면 저장본을 지우고 실행을 실패로 끝낸다.
- [ ] 개인 키(`apiKey`)로 도는 실행은 저장 · 재생하지 않는다.

## 설계

재사용: `callKey`(`platform/ai/client.ts`) · `createRedisResource`의 ioredis · `FixtureAiClient`의 조각 크기(34자) · `ClaudeAgentRuntime`의 `step` · `start`와 도구 처리기.

- `platform/ai/replay.ts`(새 파일)
  - `ReplayGate`: 이메일 목록을 `users` 컬렉션으로 한 번씩 확인해 `allows(userId)`를 답한다.
  - `ReplayStore`: Redis `ai-replay:{kind}:{key}`에 JSON을 14일 TTL로 읽고 쓴다. Redis 오류는 저장본 없음으로 다룬다.
  - `ReplayingAiClient`: `AiClient`를 감싼다. `createAiClient`가 `MeteredAiClient` 바깥에 씌운다.
- `platform/agent/replay.ts`(새 파일): 대화 키, 녹화 테이프(`text` · `start` · `call` 줄), id 대응표, 조각 내보내기.
- `platform/agent/runtime.ts`: `ClaudeAgentRuntime`이 선택 인자 `replay`를 받는다. `server.registerTool`을 감싸 처리기를 이름으로 모으고 호출을 테이프에 적는다. `query` 직전에 저장본을 찾아 있으면 재생하고 끝낸다.
- `api/main.ts` · `worker/main.ts`: 설정이 켜져 있으면 저장소와 문을 만들어 넘긴다.

```mermaid
flowchart TD
  CFG["설정 AI_REPLAY_MODE · AI_REPLAY_USER_EMAILS"]:::changed --> GATE["ReplayGate"]:::changed
  GATE --> RAC["ReplayingAiClient"]:::changed
  GATE --> RT["ClaudeAgentRuntime"]:::changed
  STORE["ReplayStore (Redis)"]:::changed --> RAC
  STORE --> RT
  RAC -->|"저장본 없음"| MET["MeteredAiClient"]:::reused --> PROV["Anthropic 클라이언트"]:::reused
  RT -->|"저장본 없음"| SDK["Agent SDK query"]:::reused
  RT -->|"저장본 있음"| TOOLS["도구 처리기 실제 실행"]:::reused
  classDef changed fill:#E1F5EE,stroke:#0F6E56,color:#085041
  classDef reused fill:#F1EFE8,stroke:#888780,stroke-dasharray:4,color:#444441
```

## 버린 대안

- 파일 픽스처(`AI_RECORD` · `fixture`) 그대로 쓰기: 프로바이더 전체가 바뀌어 모든 사용자가 녹화본만 받는다. 에이전트 대화는 이 경로를 지나지 않는다.
- 대화의 이벤트(글 · 카드)만 다시 내보내기: 카드가 녹화 때 만든 초안 id를 가리켜 승인 단추가 지금 데이터와 어긋난다.
- MongoDB 컬렉션에 저장: 스키마와 마이그레이션이 든다. 저장본은 며칠만 쓰고 버린다.

## 함정

- 재생은 도구를 실제로 실행하므로 계정 상태가 녹화 때와 다르면 결과가 달라진다. 성공하던 호출이 실패하면 저장본을 버린다.
- 프롬프트에 날짜 · id가 섞인 구조화 호출은 키가 달라져 재생되지 않는다. 그 경우 평소대로 모델을 부른다.
- 입력이 스키마에 맞지 않아 처리기에 닿지 못한 도구 호출은 테이프에 남기지 않는다.
- `MeteredAiClient` 안쪽에 두면 재생이 크레딧을 깎는다. 바깥에 둔다.

## 완료 기준

- `pnpm --filter @expresso/backend typecheck` 통과.
- `pnpm --filter @expresso/backend test`에서 새 테스트(`platform/ai/replay.test.ts` · `platform/agent/replay.test.ts`) 통과, 기존 테스트 유지.
- 로컬에서 `record`로 한 번, `replay`로 한 번 같은 말을 보내 두 번째 답변이 모델 호출 없이 끝나는 것을 확인.
