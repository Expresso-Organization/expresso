---
title: 시연 안내 오버레이
slug: demo-guide-overlay
stage: spec
status: draft
intent: .intent/intent_demo-guide-overlay.md
date: 2026-11-30
---

# 시연 안내 오버레이 — 명세

## 요구사항

- [ ] 세션에 `impersonation`이 있을 때(관리자가 데모 계정으로 들어갔을 때)만 그린다(`DemoGuideGate`, 레이아웃의 Suspense 안). 그 세션에서는 주소에 없어도 켜고, `?demo=0`이면 탭 안에 끈 기록(`off`)을 남겨 다시 마운트돼도 꺼 두며, `?demo=1`이면 처음부터 켠다. 켠 상태와 진행 단계는 탭 안(sessionStorage)에서 이어진다 — 첫 말을 보내면 홈이 `?chat=…`으로 바뀌며 `AgentChat`이 다시 마운트되기 때문이다.
- [ ] 단계는 대본의 말마다 `입력창 비추기 → 타이핑 → 보내기 짚기 → 우려내기 → 카드 비추기` 순서다. 마지막 카드 뒤에는 마크가 구석으로 물러난다.
- [ ] 진행: `→` · `PageDown`은 다음으로(보내기 짚기 단계에서는 보낸다). 실제 보내기 단추를 눌러도 다음으로 간다. `Esc`는 오버레이를 숨기고 다시 누르면 보인다.
- [ ] 타이핑은 보이는 입력창(대화 화면의 assistant-ui 입력창, 없으면 홈 첫 화면의 입력창)에 입력 이벤트로 한 글자씩 넣는다. 입력이 끝나면 글자가 대본과 정확히 같다.
- [ ] 답이 오는 중인지는 대화 화면의 「응답 중지」 단추(`.aui-composer-cancel`)가 있는지로 안다. 비출 카드는 마지막 답변(`[data-slot=aui_assistant-message-root]`)의 본문에서 글(`.aui-md`)이 아닌 마지막 큰 부품이다. 없으면 답변 전체다.
- [ ] 오버레이는 마크 말고는 포인터를 가로채지 않는다(`pointer-events: none`). 발표자는 실제 단추를 그대로 누른다. 소개 · 보내기 · 카드 비추기 단계에서는 마크를 누르면 `→`와 같이 다음으로 간다(요청자의 말: 「오버레이를 띄워서 그걸 클릭하게 하자」).
- [ ] `prefers-reduced-motion: reduce`에서는 날기 · 튀기 · 김을 끄고 위치만 바꾼다.

- [ ] 마크를 누르면(소개 · 카드 단계) 컵 가운데에서 화면 가운데 쪽으로 반원 부채꼴 메뉴를 연다. 항목이 가장자리 밖으로 나가면 부채꼴을 돌리고, 그래도 남으면 안으로 밀어 넣는다. 첫 시나리오가 위에 온다.
- [ ] 시나리오를 고르면 `open` 단계에서 「새 대화」와 같은 이동(`AGENT_CHAT_CLOSE`)으로 홈 첫 화면에 가고, 홈 입력창이 뜨면 타이핑한다. 재생 방식(`mode`: auto · manual)은 저장되어 `?demo=1`로 다시 켜도 이어진다. auto는 보내기 단계에서 1.4초 뒤 보내기 단추를 누른다.
- [ ] 리모컨 `→`는 다음 시나리오를 재생한다. 재생 중(open · type · send · brew)에는 메뉴를 열지 않는다.
- [ ] 비출 카드가 카드 여럿을 담은 묶음(자식이 모두 64px 이상)이면 그 안의 마지막 카드로 내려간다.

## 설계

재사용: `LogoMark`의 도형(컵 원 · 크레마 채움 · 손잡이 원호, 색 토큰 `--ex-accent` · `--ex-accent-soft`), assistant-ui가 붙이는 `data-slot` · 클래스 이름.

- `features/demo-guide/DemoGuide.tsx`: 단계 상태 기계와 키 처리. 앱 레이아웃(`app/(app)/layout.tsx`)에 두어 홈 → 대화 이동에도 다시 마운트되지 않는다. 홈 첫 화면 입력창은 assistant-ui 밖이라 두 입력창 모두 DOM으로 다룬다. `createPortal`로 `document.body`에 그린다.
- `features/demo-guide/MarkCharacter.tsx`: 마크 SVG. 로고 도형 그대로(평평한 크레마), 얼굴 · 김 · 물결 없음(요청자 결정). 커피 높이(`--level`)만 바뀐다. 상태(`idle` · `type` · `tap` · `brew` · `look`)를 `data-mood`로 받는다.
- `features/demo-guide/flight.ts`: 두 점 사이 비행. 낮은 2차 베지어 호, 표준 감속 곡선(.4,0,.2,1), 날 때 떠오름(--lift: 위로 6px · 그림자 확산), 기울기 없음. 반동 · 늘어남 · 눌림 · 크레마 점 없음.
- `features/demo-guide/script.ts`: 시나리오 여섯 개(메뉴 이름 · 아이콘 · 말).
- `features/demo-guide/DemoGuide.module.css`: 화면에는 선 · 칠을 더하지 않음(요청자 결정), 물결, 마크 상태별 키프레임. 색은 토큰만 쓴다.

## 버린 대안

- 화면 녹화 위에 연출을 얹기: 실제 서비스가 아니다.
- 마크가 직접 보내기를 누르기: 요청자는 발표자가 누르는 연출을 원했다. 리모컨용으로 `→`가 보내는 길은 남긴다.

## 함정

- 홈은 첫 말을 보낸 뒤 `?chat=`으로 바뀌며 `AgentChat`을 다시 마운트한다. 진행 단계를 컴포넌트 상태에만 두면 잃는다.
- 입력창은 답이 끝나기 전까지 비활성일 수 있다. 타이핑은 `isRunning`이 거짓일 때만 시작한다.
- 비춘 대상이 스크롤로 움직인다. 대상의 위치를 프레임마다 다시 재서 구멍과 마크를 따라가게 한다.

## 완료 기준

- `pnpm --filter @expresso/web typecheck` · `test` 통과.
- 로컬(`expresso_demo_overlay`, 문가령 계정)에서 `/home?demo=1` → `→` → 타이핑 → 보내기 → 답 → 카드 비추기를 브라우저 창에서 확인하고 화면을 남긴다.
