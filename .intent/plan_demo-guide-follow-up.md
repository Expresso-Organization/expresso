---
title: 시연 오버레이가 여러 차례 이어지는 답을 끝까지 따라가기
slug: demo-guide-follow-up
stage: plan
status: draft
intent: .intent/intent_demo-guide-follow-up.md
spec: .intent/spec_demo-guide-follow-up.md
date: 2026-12-01
---

# 시연 오버레이가 여러 차례 이어지는 답을 끝까지 따라가기 — 구현 계획

## 바뀌는 파일

| 파일 | 무엇을 |
|---|---|
| `services/web/src/features/demo-guide/script.ts` | `choose` 필드, 「포트폴리오」에 켬 |
| `services/web/src/features/demo-guide/demo-state.ts` | `choose` 단계, `settle` |
| `services/web/src/features/demo-guide/demo-state.test.ts` | `settle` · `choose` 복원 테스트 |
| `services/web/src/features/demo-guide/DemoGuide.tsx` | 선택지 짚기 · 누르기, `look`에서 새 실행 따라가기 |
| `services/web/src/features/demo-guide/DemoGuide.test.tsx` | 대화 화면을 흉내 낸 DOM에서 자동 · 직접 · 다른 시나리오 흐름 확인(로컬 서버를 띄울 수 없어 더함) |
| `docs/operations/DEMO_GUIDE.md` | 조작 표와 포트폴리오 시나리오 설명 |

구현 중 이 표에서 벗어나면 같은 커밋에서 이 파일을 고친다.

## 작업 순서

1. `demo-state.ts`에 `choose`와 `settle`, 테스트 먼저 — vitest로 확인
2. `script.ts`에 `choose`
3. `DemoGuide.tsx`의 `brew` · 우려내기 · 자동 누르기 · 키 · 마크 누르기 · `measure` — typecheck
4. `DEMO_GUIDE.md` 갱신
5. 검증

## 가장 위험한 단계

3단계에서 `look → brew` 전환이 다시 마운트 직후나 다른 시나리오에서 엉뚱하게 일어나는 것. `look`에 들어갈 때 답변 수를 다시 적고, 실행 표시(`.aui-composer-cancel`)만 계기로 쓴다. 깨지면 이 조건 한 줄을 되돌리면 이전 동작으로 돌아간다.

## 검증

```
pnpm --filter "@expresso/web^..." build   # 테스트가 contracts dist를 본다
pnpm --filter @expresso/web exec vitest run src/features/demo-guide
pnpm --filter @expresso/web typecheck
```

화면 확인: 데모 계정(관리자의 「이 계정으로 보기」)에서 메뉴 → 「포트폴리오」(자동 재생). 공고 선택지에서 마크가 첫 선택지를 누르고, 제작 카드와 분석 결과 답으로 옮겨 앉는지 본다. 이 PC는 로컬 서버를 띄울 수 없어(Docker 꺼짐, backend `.env` 없음) 화면 확인은 발표 전 리허설에서 한다.
