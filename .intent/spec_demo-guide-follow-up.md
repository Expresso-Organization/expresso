---
title: 시연 오버레이가 여러 차례 이어지는 답을 끝까지 따라가기
slug: demo-guide-follow-up
stage: spec
status: draft
intent: .intent/intent_demo-guide-follow-up.md
date: 2026-12-01
---

# 시연 오버레이가 여러 차례 이어지는 답을 끝까지 따라가기 — 명세

## 요구사항

- [ ] `DemoScenario`에 `choose?: boolean`을 둔다. 「포트폴리오」만 `true`다.
- [ ] 단계 `choose`를 더한다(`DemoPhase`, `PHASES`). `canPick("choose")`는 거짓이다.
- [ ] `brew`가 끝나 다음 단계를 정할 때, 시나리오의 `choose`가 참이고 마지막 답변에 열린 단일 선택지(`section[aria-label="선택지 질문"][data-state="open"]`의 `button[role="radio"]:not(:disabled)`)가 있으면 `choose`, 아니면 `look`으로 간다. 두 경우 모두 `sentAssistants`를 그때의 답변 수로 바꾼다.
- [ ] `choose` 단계에서 마크는 첫 선택지 단추 곁(보내기 단추와 같은 자리 잡기)에 앉고 mood는 `tap`이다. `auto`면 1.4초 뒤 그 단추를 누른다. 마크 누르기와 `→` · `PageDown`도 그 단추를 누른다.
- [ ] `send` · `choose` · `look`에서 실행이 시작되면(`running`) `brew`로 간다. `look`에서 시작된 실행은 발표자가 누른 카드 단추나 서버 이벤트(`brew_analysis_done`)의 답이다.
- [ ] 새로 고침으로 다시 마운트돼도 `choose`가 저장 · 복원된다(`parse`).

## 설계

`demo-state.ts`: `DemoPhase`에 `choose`, `advance`는 그대로(`canPick`이 거짓이라 넘어가지 않음). 다음 단계를 정하는 순수 함수 `settle(state, { assistants, choice })`를 두어 `look` 또는 `choose`와 새 `sentAssistants`를 돌려준다 — 테스트할 수 있게 DOM 밖에 둔다.

`DemoGuide.tsx`:
- 기존 `brew` 효과(답 수가 늘었으면 `look`)가 `settle`을 쓴다.
- 기존 「답이 시작되면 우려내기」 효과의 조건을 `send`에서 `send | choose | look`으로 넓힌다(재사용).
- 기존 `send` 자동 클릭 효과와 마크 누르기 · 키 처리에서 누를 단추를 `pressTarget(phase)`로 고른다: `send`면 `sendButton()`, `choose`면 `choiceButton()`.
- `measure`의 `send` 분기를 `choose`에도 쓴다(대상 단추만 다르다).

`script.ts`: 「포트폴리오」에 `choose: true`.

## 버린 대안

- 모든 시나리오의 선택지를 자동으로 누르기: 「새 기록」 인터뷰의 선택지까지 첫 항목으로 답해 버려 발표 의도와 다르다.
- 시나리오 문장을 바꿔 선택지를 건너뛰게 하기: 모델이 여전히 물을 수 있고 분석 결과 알림은 따라가지 못한다.

## 함정

- `look → brew`로 다시 들어갈 때 `sentAssistants`가 이전 보내기 때의 값이면, 다시 마운트된 직후 불러오는 중에 바로 `look`으로 넘어갈 수 있다. `look` · `choose`에 들어갈 때 답변 수를 다시 적어 막는다.
- 선택지를 누른 뒤 실행이 시작되기 전 잠깐 동안 선택지는 `sending`으로 닫힌다. 그동안 `choiceButton()`이 null이면 마크는 마지막 답변 위로 물러난다 — 깜빡임만 있고 흐름은 이어진다.
- 실행이 새 답변 없이 끝나면(취소 등) `brew`에 머문다. 기존 동작과 같고 메뉴 대신 `?demo=1`로 다시 시작할 수 있다.

## 완료 기준

- `pnpm --filter @expresso/web exec vitest run src/features/demo-guide` 통과(`settle` · `choose` 복원 테스트 포함).
- `pnpm --filter @expresso/web typecheck` 통과.
