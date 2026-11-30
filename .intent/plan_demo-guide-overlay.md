---
title: 시연 안내 오버레이
slug: demo-guide-overlay
stage: plan
status: draft
intent: .intent/intent_demo-guide-overlay.md
spec: .intent/spec_demo-guide-overlay.md
date: 2026-11-30
---

# 시연 안내 오버레이 — 구현 계획

## 바뀌는 파일

| 파일 | 무엇을 |
|---|---|
| `services/web/src/features/demo-guide/script.ts` | 대본 |
| `services/web/src/features/demo-guide/flight.ts` | 곡선 비행 · 크레마 점 |
| `services/web/src/features/demo-guide/MarkCharacter.tsx` | 마크 캐릭터 SVG |
| `services/web/src/features/demo-guide/DemoGuide.tsx` | 단계 상태 기계 · 키 · 비추기 |
| `services/web/src/features/demo-guide/DemoGuide.module.css` | 구멍 · 물결 · 상태별 움직임 |
| `services/web/src/features/demo-guide/demo-state.test.ts` | 켜기 · 단계 이어가기 · 카드 고르기 테스트 |
| `services/web/src/app/(app)/layout.tsx` | 앱 레이아웃에 `DemoGuide` 마운트 — 홈 → 대화 이동에도 다시 마운트되지 않는다 |
| `services/web/src/app/(app)/home/HomeStart.tsx` | 홈 로고 · 입력창에 `data-demo-slot` 표시 |
| `docs/operations/DEMO_GUIDE.md` | 발표자용 켜기 · 조작 · 흐름 |

## 작업 순서

1. 대본 · 상태 저장(sessionStorage) · 카드 고르기 함수와 테스트.
2. 마크 캐릭터와 상태별 CSS.
3. 비행과 비추기 구멍.
4. 단계 상태 기계와 키 처리, 앱 레이아웃 연결. 홈 첫 화면은 assistant-ui 밖의 입력창이라 두 입력창을 DOM으로 같은 방법(입력 이벤트 · 실제 단추 누르기)으로 다룬다.
5. 로컬 실행으로 화면 확인, 움직임 다듬기.
6. typecheck · test.

```mermaid
flowchart TD
  S1["1단계: 대본 · 상태 저장<br/>script.ts"] --> S2["2단계: 마크 캐릭터<br/>MarkCharacter.tsx"]
  S2 --> S3["3단계: 비행 · 비추기<br/>flight.ts · css"]
  S3 --> S4["4단계: 단계 상태 기계<br/>DemoGuide.tsx · layout.tsx"]:::risk
  S4 --> S5["5단계: 로컬 화면 확인"]
  S5 --> S6["검증: typecheck · test"]
  classDef risk fill:#FCEBEB,stroke:#A32D2D,color:#501313
```

## 가장 위험한 단계

4단계. 홈이 첫 말을 보낸 뒤 `AgentChat`을 다시 마운트하므로 단계가 끊길 수 있다. 상태를 sessionStorage에 두고 마운트할 때 이어 받는다. 문제가 나면 주소에 `?demo=0`을 붙여 끄면 평소 화면이다.

## 검증

```
pnpm --filter @expresso/web typecheck
pnpm --filter @expresso/web test
```

화면: `http://localhost:3161/home?demo=1` → `→` → 타이핑 → 보내기 → 답 → 카드 비추기.
