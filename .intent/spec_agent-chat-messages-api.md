---
title: AI 대화 응답을 Messages API 직접 호출로 당기기
slug: agent-chat-messages-api
stage: spec
status: draft
intent: .intent/intent_agent-chat-messages-api.md
date: 2026-12-01
---

# AI 대화 응답을 Messages API 직접 호출로 당기기 — 명세

## 요구사항

- [ ] 실행에 쓸 키(`input.apiKey`, 없으면 서버 키 `config.anthropicApiKey`)가 있으면 `query()`를 부르지 않고 Messages API 스트림으로 돈다. 키가 없으면 지금 SDK 경로로 돈다.
- [ ] 두 경로는 같은 시스템 프롬프트, 같은 사용자 프롬프트(JSON 한 덩어리), 같은 MCP 서버의 도구 정의와 처리기를 쓴다.
- [ ] 스트림 이벤트 처리(도구 블록 시작 → running 행, 글 블록 사이 빈 줄, `text_delta` 내보내기)는 두 경로가 한 함수를 쓴다.
- [ ] 입력 검증에 걸려 처리기까지 가지 못한 도구 호출은 두 경로 모두 failed 행으로 닫힌다.
- [ ] `ask_choice` · `ask_form`이 성공하면 모델을 더 부르지 않고 끝낸다. 모델 호출은 실행당 8번까지다(넘으면 실패).
- [ ] 도구 목록에 `TOOL_NAMES`가 하나라도 빠지면 모델을 부르기 전에 실패한다.
- [ ] 취소(`input.signal`)하면 진행 중인 스트림 요청이 끊기고 `cancelled`로 끝난다.
- [ ] 서버 키 실행은 모델별 입력 · 출력 · 캐시 읽기 · 캐시 쓰기 토큰을 `agent_chat`으로 남긴다. 개인 키 실행은 남기지 않는다.

## 설계

재사용: `ClaudeAgentRuntime.run()`이 만드는 MCP 서버(`server`)와 `start` · `close` · `step`, `SYSTEM_PROMPT`, `recordAgentUsage`, 모델 티어 매핑(`config.anthropicModelSonnet ?? "claude-sonnet-5"`, `create-client.ts`와 같은 기본값).

`platform/agent/runtime.ts`
- 생성자에 세 번째 인자 `api?: { apiKey?: string; model: string; client?: (apiKey: string) => Anthropic }`를 더한다. `client`는 테스트가 가짜를 넣는 자리다.
- `run()`은 서버를 만든 뒤 프롬프트(`promptFor(input)`)를 만들고, 키가 있으면 `#viaApi`, 없으면 `#viaSdk`로 간다.
- 공용 `onStreamEvent(event)`: 지금 SDK 루프 안의 `content_block_start` · `content_block_delta` 처리를 옮긴다. SDK 루프는 `message.event`를, API 루프는 스트림 이벤트를 그대로 넘긴다.
- 공용 `failUnfinished(useId)`: `open`에 남은 호출을 failed로 닫는다.
- `#viaApi`: `InMemoryTransport`로 MCP `Client`를 서버에 붙여 `listTools()`로 도구를 받고, 시스템 블록 끝에 `cache_control`을 단다. `messages.stream({ model, max_tokens: 32_000, thinking: { type: "adaptive" }, system, tools, messages }, { signal })` → `finalMessage()`. `stop_reason`이 `tool_use`면 도구마다 `client.callTool({ name, arguments, _meta: { "claudecode/toolUseId": id } })`로 처리기를 부르고(기존 `toolUseId`가 그대로 읽는다) 결과를 `tool_result`로 붙여 다시 부른다. API 오류는 `agent execution failed`(원인은 `cause`)로 던진다.
- `#viaSdk`: 지금 코드에서 개인 키 분기(임시 HOME · 키 환경)를 뺀다. 키가 있으면 이제 이 경로에 오지 않는다.
- `recordAgentUsage`는 `costUSD`가 `null`인 행도 받는다. API 경로는 `anthropic.ts`처럼 `costUsd: null`을 남긴다(크레딧은 토큰으로 센다, `entitlements/public.ts`).

`api/main.ts`: `new ClaudeAgentRuntime(config.agentChatModel, aiUsage, { apiKey: config.anthropicApiKey, model: config.anthropicModelSonnet ?? "claude-sonnet-5" })`.

## 버린 대안

- 대화별 상주 프로세스(streaming input): 두 번째 메시지부터만 빨라지고, 대화 기록을 SDK 세션과 DB가 나눠 들게 되어 다시 보내기 · 답변 자리 다시 채우기와 어긋난다.
- 미리 띄운 프로세스 풀: 실측에서 첫 글자를 0.6초만 당겼고(Messages API는 0.8초), 프로세스마다 메모리를 잡는다.
- Tool Runner(`client.beta.messages.toolRunner`): 도구가 이미 MCP 서버에 있고, 실행 중 표시를 블록 시작 시점에 내야 해서 스트림 이벤트를 직접 다루는 루프가 맞다.

## 함정

- `claude-sonnet-5`는 강제 `tool_choice`를 받지만 여기서는 쓰지 않는다(`auto` 기본).
- Agent SDK는 MCP 도구 이름에 `mcp__expresso__`를 붙인다. API 경로는 붙이지 않은 이름을 쓰므로 `onStreamEvent`가 두 이름을 모두 알아봐야 한다.
- `thinking` 블록이 담긴 assistant 내용은 그대로 다시 보내야 한다(`message.content` 통째로).
- 기존 테스트 「개인 키는 격리된 HOME으로」는 SDK 경로가 아니라 API 경로를 검사하도록 바뀐다.

## 완료 기준

- `pnpm --filter @expresso/backend typecheck` · `test` 통과.
- 측정: `EXPRESSO_LOAD_TEST=1 EXPRESSO_AGENT_BENCH=1 AGENT_BENCH_ARMS=runtime,sdk,api npx vitest run test/load/agent-latency.test.ts` (API 키) — `runtime` 짧은 답 첫 글자 중앙값 ≤ 1.2초, `api`와 0.2초 안.
