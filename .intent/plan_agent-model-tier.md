---
title: AI 대화 모델 티어 선택
slug: agent-model-tier
stage: plan
status: accepted
intent: .intent/intent_agent-model-tier.md
spec: .intent/spec_agent-model-tier.md
date: 2026-12-01
---

# AI 대화 모델 티어 선택 — 구현 계획

## 바뀌는 파일

| 파일 | 무엇을 |
|---|---|
| `packages/contracts/src/agent-chat.ts` | 티어 스키마, 보내기 · 메시지 · 접근 계약에 `model` |
| `services/backend/src/platform/agent/runtime.ts` | `AgentInput.model`, 티어 → 모델 ID, SDK 별칭 |
| `services/backend/src/modules/agent-chat/service.ts` | 사용자 메시지에 `model` 저장, 실행에 질문의 티어 전달 |
| `services/backend/src/modules/agent-chat/routes.ts` | 접근 응답의 `model`을 기본 티어로 |
| `services/backend/src/platform/agent/runtime.test.ts` | 티어별 모델 ID 테스트 |
| `services/web/src/features/agent-chat/agent-model.ts` | 고른 티어 저장 · 구독 |
| `services/web/src/features/agent-chat/AgentModelPicker.tsx` (+ css) | 모델 단추와 메뉴 |
| `services/web/src/features/agent-chat/useAgentConversation.ts` | 보낼 때 티어 싣기 |
| `services/web/src/features/agent-chat/AgentChat.tsx` | 대화 입력창 머리에 단추 |
| `services/web/src/app/(app)/home/HomeStart.tsx` | 막힌 단추를 단추 컴포넌트로 |

## 작업 순서

1. 계약 — contracts 빌드가 통과한다.
2. 런타임 · 서비스 · 라우트 — 백엔드 tsc와 agent 테스트가 통과한다.
3. 웹 저장소 · 단추 · 보내기 — 웹 tsc와 테스트가 통과한다.
4. 로컬 화면 확인(홈과 대화 입력창 캡처) 후 PR · CI · 머지 → 운영 배포.
5. 운영 서버에서 세 티어로 런타임 한 번씩 확인.

## 가장 위험한 단계

운영 배포 뒤 Haiku · Opus 호출이 400으로 실패하는 경우. 머지 전에 서버 키로 세 모델에 도구가 든 요청을 한 번씩 보내 본다. 실패하면 그 티어만 단추에서 빼는 수정으로 되돌린다.

## 검증

```
pnpm --filter @expresso/contracts build
cd services/backend && npx tsc -p tsconfig.json --noEmit && npx vitest run src/platform/agent src/modules/agent-chat
cd services/web && npx tsc --noEmit && npx vitest run src/features/agent-chat "src/app/(app)/home"
```

화면: 홈 입력창을 눌러 펼친 뒤 모델 단추 → 메뉴 → Opus 선택, 대화 화면 입력창 머리의 같은 단추.
