---
title: AI 대화 모델 티어 선택
slug: agent-model-tier
stage: spec
status: accepted
intent: .intent/intent_agent-model-tier.md
date: 2026-12-01
---

# AI 대화 모델 티어 선택 — 명세

## 요구사항

- [ ] `packages/contracts`에 `AgentModelTierSchema = z.enum(["haiku", "sonnet", "opus"])`와 `DEFAULT_AGENT_MODEL = "sonnet"`이 있다.
- [ ] `SendAgentMessageSchema`가 `model?: AgentModelTier`를 받는다. 없으면 `sonnet`.
- [ ] 사용자 메시지(`AgentMessageSchema`)에 `model?`이 저장된다. `retry`는 그 질문의 `model`로 다시 돈다. 서버가 시작한 답(알림 · 인터뷰 첫 질문)은 `sonnet`.
- [ ] `AgentInput.model`로 티어가 런타임에 간다. API 경로는 haiku → `claude-haiku-5-5`, sonnet → `api.model ?? "claude-sonnet-5"`, opus → `claude-opus-5-5`. SDK 경로는 별칭(`haiku` · `sonnet` · `opus`)을 그대로 넘긴다.
- [ ] `GET /agent/access`의 `model`은 `AgentModelTierSchema`(기본값 `sonnet`)다.
- [ ] 웹: 홈 입력창과 대화 입력창 머리에 같은 모델 단추가 있고, 고르면 `localStorage`(`expresso.agent.model`)에 남는다. 보내는 말(`useAgentConversation.send`)에 그 값이 실린다.

## 설계

- 계약: `agent-chat.ts`에 스키마를 더하고 `AgentChatAccessSchema.model`을 enum으로 넓힌다. Mongo 검증기(0009)는 메시지 안을 보지 않으므로 마이그레이션은 없다.
- 서비스: `AgentChatService.send`가 `input.model`을 사용자 메시지에 싣는다. `execute`는 `row.run.requestId`로 질문을 찾아 그 `model`을 `runtime.run`에 넘긴다(`send`와 `retry`가 같은 길로 간다).
- 런타임: `viaApi`의 `model` 계산을 `agentApiModel(tier, api.model)`로 바꾼다. 사고(`adaptive`) · 도구 선택(auto) · 캐시는 그대로다 — Haiku 5.5 · Opus 5.5 모두 adaptive를 받고, 강제 `tool_choice`를 쓰지 않으므로 400이 없다. 사용량은 모델 ID별로 이미 남는다.
- 웹: `features/agent-chat/agent-model.ts`에 `useAgentModel()`(useSyncExternalStore + localStorage)과 `readAgentModel()`을 둔다. `AgentModelPicker` 컴포넌트(단추 + 세 항목 메뉴)를 `HomeStart`의 막힌 단추 자리와 `ComposerHead`에 놓는다. `send`는 `readAgentModel()`을 본문에 싣는다.

## 버린 대안

- 대화 문서에 모델을 저장: 대화를 바꿔도 따라오지 않아 홈에서 고른 값과 갈린다. 메시지마다 싣는 편이 단순하다.
- `ANTHROPIC_MODEL_HAIKU` · `ANTHROPIC_MODEL_OPUS` 재사용: 이 값의 기본값(`claude-opus-4-5`)은 강제 도구 호출을 쓰는 `AnthropicAiClient`용이라 대화에 맞지 않는다.

## 함정

- `AgentChatAccessSchema`와 `AgentMessageSchema`는 `strictObject`다. 웹과 백엔드는 한 배포로 같이 올라가지만, 열려 있던 옛 탭은 새 필드가 든 응답을 거절할 수 있다(새로고침으로 풀림).
- Opus 5.5 · Haiku 5.5의 effort 기본값은 `medium`, Sonnet 5는 `high`다. 지금처럼 지정하지 않는다.
- Opus 5.5는 생각 블록을 대화와 묶는다. 런타임은 한 실행 안에서 응답을 덧붙이기만 하므로 문제없다.

## 완료 기준

- `pnpm --filter @expresso/contracts build`, 백엔드 · 웹 `tsc --noEmit` 통과.
- `vitest run src/platform/agent src/modules/agent-chat`(backend), 웹 `features/agent-chat` · `app/(app)/home` 테스트 통과.
- 운영 배포 뒤 서버에서 세 티어로 대화 런타임을 한 번씩 돌려 답과 모델 ID를 확인한다.
